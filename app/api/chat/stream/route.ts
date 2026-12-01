import { ApiError, GoogleGenAI } from "@google/genai";

import { chatError, mapStatusToChatError, toChatErrorBody, type ChatErrorBody } from "@/lib/chat/errors";
import { parseChatRequest } from "@/lib/chat/messages";
import { runChatTurn } from "@/lib/chat/run-turn";
import { getRequestUser, unauthorizedResponse } from "@/lib/supabase/require-user";

export async function POST(request: Request) {
  if (!(await getRequestUser(request))) return unauthorizedResponse();

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (process.env.GEMINI_MODEL || process.env.LLM_MODEL)?.trim();

  if (!apiKey || !model) {
    return jsonError(chatError("CONFIG_ERROR"));
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(chatError("BAD_REQUEST"));
  }

  const parsed = parseChatRequest(body);
  if (!parsed) {
    return jsonError(chatError("BAD_REQUEST"));
  }

  const ai = new GoogleGenAI({ apiKey });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        await runChatTurn({
          ai,
          model,
          messages: parsed.messages,
          sessionIds: parsed.sessionIds,
          signal: request.signal,
          send,
        });
      } catch (error) {
        if (request.signal.aborted || isAbortError(error)) return;
        console.error("[chat] gemini stream failed", statusOf(error), error instanceof Error ? error.message : error);
        send("error", toChatErrorBody(mapGeminiError(error)));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

function jsonError(error: ChatErrorBody & { status: number }) {
  return Response.json(toChatErrorBody(error), { status: error.status });
}

function mapGeminiError(error: unknown) {
  const status = statusOf(error);
  if (status === undefined) return chatError("UPSTREAM_ERROR");
  if (status === 404) {
    return {
      ...chatError("UPSTREAM_ERROR"),
      message: "설정한 모델을 찾을 수 없습니다.",
      retryable: false,
    };
  }
  return mapStatusToChatError(status);
}

function statusOf(error: unknown) {
  if (error instanceof ApiError) return error.status;
  if (typeof error === "object" && error && "status" in error && typeof error.status === "number") {
    return error.status;
  }
  return undefined;
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}
