import { initialServers } from "@/lib/inspector/servers";
import type { InspectorServer, KeyValueRow, SessionSnapshot } from "@/lib/inspector/types";

export const INSPECTOR_STORAGE_KEY = "ai-chat-app:inspector";

export type InspectorDiskState = {
  version: 1;
  activeId: string | null;
  servers: InspectorServer[];
  sessions: Record<string, SessionSnapshot>;
};

export const DEFAULT_INSPECTOR_STATE: InspectorDiskState = {
  version: 1,
  activeId: initialServers[0]?.id ?? null,
  servers: initialServers,
  sessions: {},
};

export function readLegacyInspectorDisk(): InspectorDiskState | null {
  try {
    const raw = localStorage.getItem(INSPECTOR_STORAGE_KEY);
    if (!raw) return null;
    return parseDisk(raw);
  } catch {
    return null;
  }
}

export function clearLegacyInspectorDisk() {
  localStorage.removeItem(INSPECTOR_STORAGE_KEY);
}

export function cloneState(state: InspectorDiskState): InspectorDiskState {
  return {
    version: 1,
    activeId: state.activeId,
    servers: state.servers.map((server) => ({
      ...server,
      env: server.env.map((row) => ({ ...row })),
      headers: server.headers.map((row) => ({ ...row })),
    })),
    sessions: { ...state.sessions },
  };
}

function parseDisk(raw: string): InspectorDiskState | null {
  let data: unknown;
  try {
    data = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.servers)) return null;

  const servers = data.servers.filter(isServer);
  if (servers.length === 0) return null;

  const ids = new Set(servers.map((server) => server.id));
  const sessions: Record<string, SessionSnapshot> = {};
  if (isRecord(data.sessions)) {
    for (const [id, value] of Object.entries(data.sessions)) {
      if (!ids.has(id)) continue;
      const snapshot = parseSessionSnapshot(value);
      if (snapshot) sessions[id] = snapshot;
    }
  }

  const normalized = servers.map((server) => {
    if (server.status !== "connected" || sessions[server.id]) return server;
    return { ...server, status: "disconnected" as const };
  });

  const activeId = typeof data.activeId === "string" && normalized.some((server) => server.id === data.activeId)
    ? data.activeId
    : (normalized[0]?.id ?? null);

  return { version: 1, activeId, servers: normalized, sessions };
}

export function parseSessionSnapshot(value: unknown): SessionSnapshot | null {
  if (!isRecord(value) || typeof value.sessionId !== "string" || !value.sessionId.trim()) return null;
  if (!Array.isArray(value.tools) || !Array.isArray(value.resources) || !Array.isArray(value.templates) || !Array.isArray(value.prompts)) {
    return null;
  }
  return value as SessionSnapshot;
}

function isServer(value: unknown): value is InspectorServer {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.transport === "stdio" || value.transport === "http") &&
    typeof value.command === "string" &&
    typeof value.argsText === "string" &&
    typeof value.cwd === "string" &&
    Array.isArray(value.env) &&
    value.env.every(isRow) &&
    typeof value.url === "string" &&
    Array.isArray(value.headers) &&
    value.headers.every(isRow) &&
    (value.status === "connected" || value.status === "disconnected")
  );
}

function isRow(value: unknown): value is KeyValueRow {
  if (!isRecord(value)) return false;
  return typeof value.id === "string" && typeof value.key === "string" && typeof value.value === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
