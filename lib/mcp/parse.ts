import { recordToRows } from "@/lib/inspector/servers";
import type { InspectorServer, McpTransport } from "@/lib/inspector/types";
import { fail } from "@/lib/mcp/errors";

export function parseConnectBody(body: unknown): InspectorServer {
  if (!isRecord(body)) fail("BAD_REQUEST");
  const transport = body.transport;
  if (transport !== "stdio" && transport !== "http") fail("BAD_REQUEST", "전송 방식을 확인하세요.");

  return {
    id: "request",
    name: readString(body.name, "server"),
    transport: transport satisfies McpTransport,
    command: readString(body.command),
    argsText: readArgs(body.args ?? body.argsText),
    cwd: readString(body.cwd),
    env: recordToRows(readStringMap(body.env), "env"),
    url: readString(body.url),
    headers: recordToRows(readStringMap(body.headers), "header"),
    status: "disconnected",
  };
}

export function parseToolCall(body: unknown) {
  if (!isRecord(body) || typeof body.name !== "string" || !body.name.trim()) {
    fail("BAD_REQUEST", "도구 이름을 입력하세요.");
  }
  if (body.arguments !== undefined && !isRecord(body.arguments)) {
    fail("BAD_REQUEST", "인자는 객체여야 합니다.");
  }
  return { name: body.name.trim(), arguments: isRecord(body.arguments) ? body.arguments : {} };
}

export function parseResourceRead(body: unknown) {
  if (!isRecord(body) || typeof body.uri !== "string" || !body.uri.trim()) {
    fail("BAD_REQUEST", "리소스 URI를 입력하세요.");
  }
  return { uri: body.uri.trim() };
}

export function parsePromptGet(body: unknown) {
  if (!isRecord(body) || typeof body.name !== "string" || !body.name.trim()) {
    fail("BAD_REQUEST", "프롬프트 이름을 입력하세요.");
  }
  const args = body.arguments;
  if (args !== undefined && !isRecord(args)) fail("BAD_REQUEST", "인자는 객체여야 합니다.");
  const arguments_: Record<string, string> = {};
  if (args) {
    for (const [key, value] of Object.entries(args)) {
      if (typeof value !== "string") fail("BAD_REQUEST", `${key}는 문자열이어야 합니다.`);
      arguments_[key] = value;
    }
  }
  return { name: body.name.trim(), arguments: arguments_ };
}

function readString(value: unknown, fallback = "") {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") fail("BAD_REQUEST");
  return value;
}

function readArgs(value: unknown) {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    fail("BAD_REQUEST", "args는 문자열 배열이어야 합니다.");
  }
  return value.join("\n");
}

function readStringMap(value: unknown) {
  if (value === undefined) return {};
  if (Array.isArray(value)) {
    const rows = value.flatMap((item) => {
      if (!isRecord(item) || typeof item.key !== "string") return [];
      return [[item.key, typeof item.value === "string" ? item.value : ""] as const];
    });
    return Object.fromEntries(rows);
  }
  if (!isRecord(value)) fail("BAD_REQUEST");
  const map: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") fail("BAD_REQUEST");
    map[key] = entry;
  }
  return map;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
