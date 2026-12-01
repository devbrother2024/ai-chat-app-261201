import type { FunctionDeclaration } from "@google/genai";

import type { ChatToolCall } from "@/lib/chat/types";
import { getSessionClient } from "@/lib/mcp/session";

export type McpToolBinding = {
  geminiName: string;
  toolName: string;
  sessionId: string;
  serverName: string;
  declaration: FunctionDeclaration;
};

const MAX_RESULT_CHARS = 12_000;

export async function loadMcpToolBindings(sessionIds: string[]): Promise<McpToolBinding[]> {
  const bindings: McpToolBinding[] = [];
  const used = new Set<string>();

  for (const [index, sessionId] of sessionIds.entries()) {
    const client = getSessionClient(sessionId);
    if (!client) continue;
    const capabilities = client.getServerCapabilities() ?? {};
    if (!capabilities.tools) continue;

    const identity = client.getServerVersion();
    const serverName = identity?.name?.trim() || `server-${index + 1}`;
    let tools: { name: string; description?: string; inputSchema?: unknown }[] = [];
    try {
      tools = (await client.listTools()).tools;
    } catch {
      continue;
    }

    for (const tool of tools) {
      const geminiName = uniqueName(`s${index}_${sanitize(tool.name)}`, used);
      used.add(geminiName);
      bindings.push({
        geminiName,
        toolName: tool.name,
        sessionId,
        serverName,
        declaration: {
          name: geminiName,
          description: [serverName, tool.description].filter(Boolean).join(" — ").slice(0, 1024),
          parametersJsonSchema: tool.inputSchema ?? { type: "object", properties: {} },
        },
      });
    }
  }

  return bindings;
}

export async function callBoundTool(binding: McpToolBinding, args: Record<string, unknown>) {
  const client = getSessionClient(binding.sessionId);
  if (!client) return { result: null, error: "MCP 세션이 없습니다." };

  try {
    const result = await client.callTool({ name: binding.toolName, arguments: args });
    return { result };
  } catch (error) {
    return {
      result: null,
      error: error instanceof Error && error.message.trim() ? error.message : "도구 실행에 실패했습니다.",
    };
  }
}

export function functionResponsePayload(result: unknown, error?: string) {
  if (error) return { error };
  try {
    const redacted = JSON.parse(JSON.stringify(result, redactForModel)) as unknown;
    const text = extractText(redacted);
    return { output: text ?? redacted };
  } catch {
    return { output: String(result) };
  }
}

export function toolEvent(
  call: Pick<ChatToolCall, "id" | "name" | "serverName" | "arguments" | "status"> &
    Partial<Pick<ChatToolCall, "result" | "error">>,
): ChatToolCall {
  return {
    id: call.id,
    name: call.name,
    serverName: call.serverName,
    arguments: call.arguments,
    status: call.status,
    result: call.result === undefined ? undefined : serialize(call.result),
    error: call.error,
  };
}

function sanitize(name: string) {
  const safe = name.replace(/[^a-zA-Z0-9_.\-:]/g, "_").replace(/^[^a-zA-Z_]+/, "_");
  return (safe || "tool").slice(0, 96);
}

function uniqueName(base: string, used: Set<string>) {
  const clipped = base.slice(0, 120);
  if (!used.has(clipped)) return clipped;
  let index = 2;
  while (used.has(`${clipped}_${index}`)) index += 1;
  return `${clipped}_${index}`.slice(0, 128);
}

function extractText(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || !("content" in value) || !Array.isArray(value.content)) {
    return null;
  }
  const texts = value.content.flatMap((item) => {
    if (!item || typeof item !== "object" || !("text" in item)) return [];
    return typeof item.text === "string" ? [item.text] : [];
  });
  return texts.length > 0 ? texts.join("\n").slice(0, MAX_RESULT_CHARS) : null;
}

function serialize(value: unknown) {
  try {
    return JSON.parse(JSON.stringify(value)) as unknown;
  } catch {
    return { text: String(value) };
  }
}

function redactForModel(key: string, value: unknown) {
  if ((key === "data" || key === "blob") && typeof value === "string" && value.length > 80) {
    return `[${key} omitted, ${value.length} chars]`;
  }
  if (typeof value === "string" && value.length > MAX_RESULT_CHARS) {
    return `${value.slice(0, MAX_RESULT_CHARS)}…`;
  }
  return value;
}
