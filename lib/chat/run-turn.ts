import { GoogleGenAI, type Content, type FunctionCall, type Part } from "@google/genai";

import { chatError, toChatErrorBody } from "@/lib/chat/errors";
import {
  callBoundTool,
  functionResponsePayload,
  loadMcpToolBindings,
  toolEvent,
  type McpToolBinding,
} from "@/lib/chat/mcp-tools";
import type { ChatRequestMessage } from "@/lib/chat/types";

const MAX_TOOL_STEPS = 8;

type RunTurnInput = {
  ai: GoogleGenAI;
  model: string;
  messages: ChatRequestMessage[];
  sessionIds: string[];
  signal: AbortSignal;
  send: (event: string, data: unknown) => void;
};

export async function runChatTurn({ ai, model, messages, sessionIds, signal, send }: RunTurnInput) {
  const bindings = sessionIds.length > 0 ? await loadMcpToolBindings(sessionIds) : [];
  const byName = new Map(bindings.map((binding) => [binding.geminiName, binding]));
  const contents: Content[] = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  let emitted = false;
  for (let step = 0; step < MAX_TOOL_STEPS; step += 1) {
    if (signal.aborted) return;

    const { text, calls, modelParts } = await streamModel({
      ai,
      model,
      contents,
      bindings,
      signal,
      send,
    });

    if (signal.aborted) return;
    if (text) emitted = true;

    if (calls.length === 0) {
      if (!emitted) send("error", toChatErrorBody(chatError("UPSTREAM_ERROR")));
      else send("done", {});
      return;
    }

    contents.push({ role: "model", parts: modelParts });
    contents.push({
      role: "user",
      parts: await Promise.all(calls.map((call) => runTool(call, byName, send))),
    });
  }

  send("error", toChatErrorBody(chatError("UPSTREAM_ERROR")));
}

async function streamModel({
  ai,
  model,
  contents,
  bindings,
  signal,
  send,
}: {
  ai: GoogleGenAI;
  model: string;
  contents: Content[];
  bindings: McpToolBinding[];
  signal: AbortSignal;
  send: (event: string, data: unknown) => void;
}) {
  const stream = await ai.models.generateContentStream({
    model,
    contents,
    config: {
      abortSignal: signal,
      systemInstruction:
        bindings.length > 0
          ? "필요한 경우에만 제공된 MCP 도구를 사용하세요. 도구 결과를 반영해 사용자에게 최종 답을 주세요."
          : undefined,
      tools: bindings.length > 0 ? [{ functionDeclarations: bindings.map((item) => item.declaration) }] : undefined,
      automaticFunctionCalling: { disable: true },
    },
  });

  let text = "";
  const calls = new Map<string, FunctionCall>();
  let thoughtParts: Part[] = [];
  let callParts: Part[] = [];

  for await (const chunk of stream) {
    if (signal.aborted) break;
    const delta = chunk.text;
    if (delta) {
      text += delta;
      send("delta", { text: delta });
    }
    for (const call of chunk.functionCalls ?? []) {
      const key = call.id || `${call.name ?? "tool"}:${JSON.stringify(call.args ?? {})}`;
      calls.set(key, call);
    }
    const parts = chunk.candidates?.[0]?.content?.parts ?? [];
    const thoughts = parts.filter((part) => (part.thought || part.thoughtSignature) && !part.functionCall);
    const functions = parts.filter((part) => part.functionCall);
    if (thoughts.length > 0) thoughtParts = thoughts;
    if (functions.length > 0) callParts = functions;
  }

  const namedCalls = [...calls.values()].filter((call) => call.name);
  const modelParts =
    callParts.length > 0
      ? [...thoughtParts, ...callParts]
      : namedCalls.length > 0
        ? namedCalls.map((call) => ({ functionCall: call }))
        : [];

  return { text, calls: namedCalls, modelParts };
}

async function runTool(
  call: FunctionCall,
  byName: Map<string, McpToolBinding>,
  send: (event: string, data: unknown) => void,
): Promise<Part> {
  const name = call.name ?? "tool";
  const args = isRecord(call.args) ? call.args : {};
  const binding = resolveBinding(name, byName);
  const id = call.id || crypto.randomUUID();
  const displayName = binding?.toolName ?? name;
  const serverName = binding?.serverName;

  send(
    "tool",
    toolEvent({
      id,
      name: displayName,
      serverName,
      arguments: args,
      status: "running",
    }),
  );

  if (!binding) {
    const error = "알 수 없는 도구입니다.";
    send("tool", toolEvent({ id, name: displayName, serverName, arguments: args, status: "error", error }));
    return functionResponsePart(call.id, name, functionResponsePayload(null, error));
  }

  const { result, error } = await callBoundTool(binding, args);
  if (error) {
    send("tool", toolEvent({ id, name: displayName, serverName, arguments: args, status: "error", error }));
    return functionResponsePart(call.id, name, functionResponsePayload(null, error));
  }

  send(
    "tool",
    toolEvent({
      id,
      name: displayName,
      serverName,
      arguments: args,
      status: "done",
      result,
    }),
  );
  return functionResponsePart(call.id, name, functionResponsePayload(result));
}

function resolveBinding(name: string, byName: Map<string, McpToolBinding>) {
  const exact = byName.get(name);
  if (exact) return exact;
  const matches = [...byName.values()].filter((item) => item.toolName === name || item.geminiName === name);
  return matches.length === 1 ? matches[0] : undefined;
}

function functionResponsePart(id: string | undefined, name: string, response: Record<string, unknown>): Part {
  return { functionResponse: id ? { id, name, response } : { name, response } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
