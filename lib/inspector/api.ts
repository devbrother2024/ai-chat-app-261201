import type {
  InspectorServer,
  PromptMessageView,
  ResourceContent,
  SessionSnapshot,
} from "@/lib/inspector/types";
import { authHeaders } from "@/lib/supabase/auth-fetch";

export async function createMcpSession(server: InspectorServer) {
  const response = await fetch("/api/mcp/sessions", {
    method: "POST",
    headers: await authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(server),
  });
  return readJson<SessionSnapshot>(response);
}

export async function loadMcpSession(sessionId: string) {
  const response = await fetch(`/api/mcp/sessions/${sessionId}`, {
    method: "POST",
    headers: await authHeaders(),
  });
  if (response.status === 404) return null;
  return readJson<SessionSnapshot>(response);
}

export async function deleteMcpSession(sessionId: string) {
  const response = await fetch(`/api/mcp/sessions/${sessionId}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (response.status === 204) return;
  await readJson<never>(response);
}

export async function callMcpTool(sessionId: string, name: string, args: Record<string, unknown>) {
  const response = await fetch(`/api/mcp/sessions/${sessionId}/tools`, {
    method: "POST",
    headers: await authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ name, arguments: args }),
  });
  return readJson<unknown>(response);
}

export async function readMcpResource(sessionId: string, uri: string) {
  const response = await fetch(`/api/mcp/sessions/${sessionId}/resources`, {
    method: "POST",
    headers: await authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ uri }),
  });
  const result = await readJson<{ contents?: unknown }>(response);
  return Array.isArray(result.contents) ? result.contents.flatMap(toResourceContent) : [];
}

export async function getMcpPrompt(sessionId: string, name: string, args: Record<string, string>) {
  const response = await fetch(`/api/mcp/sessions/${sessionId}/prompts`, {
    method: "POST",
    headers: await authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ name, arguments: args }),
  });
  const result = await readJson<{ messages?: unknown }>(response);
  return Array.isArray(result.messages) ? result.messages.flatMap(toPromptMessage) : [];
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.ok) {
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("요청에 실패했습니다.");
  }
  throw new Error(errorMessage(body));
}

function errorMessage(value: unknown) {
  if (isRecord(value) && typeof value.message === "string" && value.message.trim()) return value.message;
  return "요청에 실패했습니다.";
}

function toResourceContent(value: unknown): ResourceContent[] {
  if (!isRecord(value) || typeof value.uri !== "string") return [];
  return [
    {
      uri: value.uri,
      mimeType: typeof value.mimeType === "string" ? value.mimeType : undefined,
      text: typeof value.text === "string" ? value.text : undefined,
      blob: typeof value.blob === "string" ? value.blob : undefined,
    },
  ];
}

function toPromptMessage(value: unknown): PromptMessageView[] {
  if (!isRecord(value) || typeof value.role !== "string") return [];
  return [{ role: value.role, content: promptContent(value.content) }];
}

function promptContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(promptContent).filter(Boolean).join("\n");
  if (isRecord(value)) {
    if (typeof value.text === "string") return value.text;
    if (value.type === "resource" || value.type === "resource_link") {
      return JSON.stringify(value, null, 2);
    }
  }
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
