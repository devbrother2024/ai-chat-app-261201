import { argumentLines, recordToRows, rowsToRecord } from "@/lib/inspector/servers";
import type { InspectorServer, McpTransport } from "@/lib/inspector/types";

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export const exampleConfig = `{
  "mcpServers": {
    "filesystem": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]
    },
    "github": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": ""
      }
    },
    "postgres": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres", "postgresql://postgres:postgres@localhost:5432/app"]
    },
    "context7": {
      "type": "http",
      "url": "https://mcp.context7.com/mcp",
      "headers": {
        "CONTEXT7_API_KEY": ""
      }
    },
    "remote": {
      "type": "http",
      "url": "https://example.com/mcp",
      "headers": {
        "Authorization": "Bearer TOKEN"
      }
    }
  }
}`;

export function parseMcpConfig(text: string): Parsed<InspectorServer[]> {
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, error: "JSON 형식이 아닙니다." };
  }

  if (!isRecord(data) || !isRecord(data.mcpServers)) {
    return { ok: false, error: "최상위에 mcpServers 객체가 필요합니다." };
  }

  const entries = Object.entries(data.mcpServers);
  if (entries.length === 0) return { ok: false, error: "가져올 서버가 없습니다." };

  const servers: InspectorServer[] = [];
  for (const [name, value] of entries) {
    if (!name.trim()) return { ok: false, error: "서버 이름이 비어 있습니다." };
    if (!isRecord(value)) return { ok: false, error: `${name} 설정이 객체가 아닙니다.` };

    const transport = resolveTransport(name, value);
    if (!transport.ok) return transport;

    const command = readString(value.command);
    const args = readArgs(name, value.args);
    const env = readStringMap(value.env, `${name}의 env`);
    const cwd = readString(value.cwd);
    const url = readString(value.url);
    const headers = readStringMap(value.headers, `${name}의 headers`);

    if (!command.ok) return { ok: false, error: `${name}의 command는 문자열이어야 합니다.` };
    if (!args.ok) return args;
    if (!env.ok) return env;
    if (!cwd.ok) return { ok: false, error: `${name}의 cwd는 문자열이어야 합니다.` };
    if (!url.ok) return { ok: false, error: `${name}의 url은 문자열이어야 합니다.` };
    if (!headers.ok) return headers;

    servers.push({
      id: crypto.randomUUID(),
      name: name.trim(),
      transport: transport.value,
      command: command.value,
      argsText: args.value.join("\n"),
      cwd: cwd.value,
      env: recordToRows(env.value, `${name}-env`),
      url: url.value,
      headers: recordToRows(headers.value, `${name}-header`),
      status: "disconnected",
    });
  }

  return { ok: true, value: servers };
}

export function serializeMcpConfig(servers: InspectorServer[]): Parsed<string> {
  const used = new Set<string>();
  const mcpServers: Record<string, Record<string, unknown>> = {};

  for (const server of servers) {
    const env = rowsToRecord(server.env);
    if (!env.ok) return { ok: false, error: `${server.name} 환경 변수: ${env.error}` };
    const headers = rowsToRecord(server.headers);
    if (!headers.ok) return { ok: false, error: `${server.name} 헤더: ${headers.error}` };

    const name = uniqueName(server.name, used);
    if (server.transport === "stdio") {
      const entry: Record<string, unknown> = {
        type: "stdio",
        command: server.command.trim(),
        args: argumentLines(server.argsText),
      };
      if (server.cwd.trim()) entry.cwd = server.cwd.trim();
      if (Object.keys(env.value).length > 0) entry.env = env.value;
      mcpServers[name] = entry;
      continue;
    }

    const entry: Record<string, unknown> = {
      type: "http",
      url: server.url.trim(),
    };
    if (Object.keys(headers.value).length > 0) entry.headers = headers.value;
    mcpServers[name] = entry;
  }

  return { ok: true, value: JSON.stringify({ mcpServers }, null, 2) };
}

function resolveTransport(name: string, value: Record<string, unknown>): Parsed<McpTransport> {
  const type = typeof value.type === "string" ? value.type : typeof value.transport === "string" ? value.transport : "";
  const normalized = type.toLowerCase().replaceAll("_", "-");
  if (normalized === "sse") {
    return { ok: false, error: `${name}은 SSE입니다. STDIO 또는 Streamable HTTP만 가져올 수 있습니다.` };
  }
  if (normalized === "stdio") return { ok: true, value: "stdio" };
  if (normalized === "http" || normalized === "streamable-http") return { ok: true, value: "http" };
  if (normalized) {
    return { ok: false, error: `${name}의 type "${type}"은 지원하지 않습니다.` };
  }

  const hasCommand = typeof value.command === "string" && value.command.trim().length > 0;
  const hasUrl = typeof value.url === "string" && value.url.trim().length > 0;
  if (hasCommand && hasUrl) {
    return { ok: false, error: `${name}에 command와 url이 함께 있습니다. type을 지정하세요.` };
  }
  if (hasUrl) return { ok: true, value: "http" };
  if (hasCommand) return { ok: true, value: "stdio" };
  return { ok: false, error: `${name}에 command 또는 url이 필요합니다.` };
}

function readArgs(name: string, value: unknown): Parsed<string[]> {
  if (value === undefined) return { ok: true, value: [] };
  if (typeof value === "string") return { ok: true, value: argumentLines(value) };
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: `${name}의 args는 문자열 배열이어야 합니다.` };
  }
  return { ok: true, value: value };
}

function readString(value: unknown): Parsed<string> {
  if (value === undefined) return { ok: true, value: "" };
  if (typeof value !== "string") return { ok: false, error: "" };
  return { ok: true, value };
}

function readStringMap(value: unknown, label: string): Parsed<Record<string, string>> {
  if (value === undefined) return { ok: true, value: {} };
  if (!isRecord(value)) return { ok: false, error: `${label}는 객체여야 합니다.` };
  const map: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return { ok: false, error: `${label}.${key}는 문자열이어야 합니다.` };
    map[key] = entry;
  }
  return { ok: true, value: map };
}

function uniqueName(name: string, used: Set<string>) {
  const base = name.trim() || "server";
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let index = 2;
  while (used.has(`${base}-${index}`)) index += 1;
  const next = `${base}-${index}`;
  used.add(next);
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
