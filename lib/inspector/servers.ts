import type { InspectorServer, KeyValueRow, McpTransport } from "@/lib/inspector/types";

export const initialServers: InspectorServer[] = [
  {
    id: "preview-filesystem",
    name: "filesystem",
    transport: "stdio",
    command: "npx",
    argsText: "-y\n@modelcontextprotocol/server-filesystem\n/tmp",
    cwd: "",
    env: [],
    url: "",
    headers: [],
    status: "disconnected",
  },
  {
    id: "preview-github",
    name: "github",
    transport: "stdio",
    command: "npx",
    argsText: "-y\n@modelcontextprotocol/server-github",
    cwd: "",
    env: [{ id: "github-env-0", key: "GITHUB_PERSONAL_ACCESS_TOKEN", value: "" }],
    url: "",
    headers: [],
    status: "disconnected",
  },
  {
    id: "preview-postgres",
    name: "postgres",
    transport: "stdio",
    command: "npx",
    argsText: "-y\n@modelcontextprotocol/server-postgres\npostgresql://postgres:postgres@localhost:5432/app",
    cwd: "",
    env: [],
    url: "",
    headers: [],
    status: "disconnected",
  },
  {
    id: "preview-context7",
    name: "context7",
    transport: "http",
    command: "",
    argsText: "",
    cwd: "",
    env: [],
    url: "https://mcp.context7.com/mcp",
    headers: [{ id: "context7-header-0", key: "CONTEXT7_API_KEY", value: "" }],
    status: "disconnected",
  },
  {
    id: "preview-http",
    name: "remote",
    transport: "http",
    command: "",
    argsText: "",
    cwd: "",
    env: [],
    url: "https://example.com/mcp",
    headers: [{ id: "remote-header-0", key: "Authorization", value: "Bearer TOKEN" }],
    status: "disconnected",
  },
];

export function createServer(existing: InspectorServer[]): InspectorServer {
  const names = new Set(existing.map((server) => server.name));
  let name = "server";
  let index = 2;
  while (names.has(name)) {
    name = `server-${index}`;
    index += 1;
  }

  return {
    id: crypto.randomUUID(),
    name,
    transport: "stdio",
    command: "",
    argsText: "",
    cwd: "",
    env: [],
    url: "",
    headers: [],
    status: "disconnected",
  };
}

export function serverSummary(server: InspectorServer) {
  if (server.transport === "http") return server.url.trim() || "URL 없음";
  const args = argumentLines(server.argsText);
  const command = [server.command.trim(), ...args].filter(Boolean).join(" ");
  return command || "명령 없음";
}

export function transportLabel(transport: McpTransport) {
  return transport === "stdio" ? "STDIO" : "Streamable HTTP";
}

export function validateServer(server: InspectorServer) {
  if (!server.name.trim()) return "이름을 입력하세요.";

  const env = rowsToRecord(server.env);
  if (!env.ok) return `환경 변수: ${env.error}`;
  const headers = rowsToRecord(server.headers);
  if (!headers.ok) return `헤더: ${headers.error}`;

  if (server.transport === "stdio") {
    if (!server.command.trim()) return "명령을 입력하세요.";
    return null;
  }

  const url = server.url.trim();
  if (!url) return "URL을 입력하세요.";
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "URL은 http 또는 https여야 합니다.";
    }
  } catch {
    return "URL 형식이 올바르지 않습니다.";
  }
  return null;
}

export function argumentLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function rowsToRecord(
  rows: KeyValueRow[],
): { ok: true; value: Record<string, string> } | { ok: false; error: string } {
  const value: Record<string, string> = {};
  for (const row of rows) {
    const key = row.key.trim();
    if (!key && !row.value) continue;
    if (!key) return { ok: false, error: "빈 키가 있습니다." };
    if (key in value) return { ok: false, error: `중복된 키입니다. ${key}` };
    value[key] = row.value;
  }
  return { ok: true, value };
}

export function recordToRows(record: Record<string, string>, prefix: string): KeyValueRow[] {
  return Object.entries(record).map(([key, value], index) => ({
    id: `${prefix}-${index}`,
    key,
    value,
  }));
}
