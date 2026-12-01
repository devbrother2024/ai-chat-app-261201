import { createMcpSession, deleteMcpSession, loadMcpSession } from "@/lib/inspector/api";
import { createServer, validateServer } from "@/lib/inspector/servers";
import { cloneState, type InspectorDiskState } from "@/lib/inspector/storage";
import type { InspectorServer, SessionSnapshot } from "@/lib/inspector/types";
import { ensureHydrated, registerInspectorStore, schedulePersist } from "@/lib/supabase/hydrate";

export type InspectorState = InspectorDiskState & {
  ready: boolean;
  busyIds: Record<string, boolean>;
  issues: Record<string, string>;
  storageError: string | null;
};

const SERVER_SNAPSHOT: InspectorState = {
  version: 1,
  activeId: null,
  servers: [],
  sessions: {},
  ready: false,
  busyIds: {},
  issues: {},
  storageError: null,
};

let memory: InspectorState | null = null;
let restorePromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

registerInspectorStore({
  apply: (disk, error) => {
    memory = {
      ...cloneState(disk),
      ready: true,
      busyIds: memory?.busyIds ?? {},
      issues: memory?.issues ?? {},
      storageError: error,
    };
    emit();
  },
  get: () => (memory?.ready ? cloneState(memory) : null),
  setError: (error) => {
    if (!memory) return;
    memory = { ...memory, storageError: error };
    emit();
  },
  reset: () => {
    memory = null;
    restorePromise = null;
    emit();
  },
});

export function subscribe(listener: () => void) {
  listeners.add(listener);
  void ensureHydrated();
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): InspectorState {
  return memory ?? SERVER_SNAPSHOT;
}

export function getServerSnapshot(): InspectorState {
  return SERVER_SNAPSHOT;
}

export function connectedMcpSessionsFrom(state: InspectorDiskState) {
  return state.servers.flatMap((server) => {
    const session = state.sessions[server.id];
    if (server.status !== "connected" || !session) return [];
    return [{ server, session }];
  });
}

export function connectedMcpSessions() {
  return connectedMcpSessionsFrom(getSnapshot());
}

export function connectedSessionIds() {
  return connectedMcpSessions().map(({ session }) => session.sessionId);
}

export function selectServer(id: string) {
  const current = readyState();
  if (!current || current.activeId === id || !current.servers.some((server) => server.id === id)) return;
  commit({ ...current, activeId: id }, true);
}

export function addServer() {
  const current = readyState();
  if (!current) return;
  const server = createServer(current.servers);
  commit(
    {
      ...current,
      servers: [...current.servers, server],
      activeId: server.id,
    },
    true,
  );
}

export function updateServer(id: string, patch: Partial<InspectorServer>) {
  const current = readyState();
  if (!current || !current.servers.some((server) => server.id === id)) return;
  const issues = { ...current.issues };
  delete issues[id];
  commit({
    ...current,
    issues,
    servers: current.servers.map((server) => (server.id === id ? { ...server, ...patch } : server)),
  });
}

export async function removeServer(id: string) {
  const current = readyState();
  if (!current || !current.servers.some((server) => server.id === id)) return;
  await closeRemote(id);
  const latest = readyState();
  if (!latest) return;
  const servers = latest.servers.filter((server) => server.id !== id);
  const sessions = { ...latest.sessions };
  delete sessions[id];
  const issues = { ...latest.issues };
  delete issues[id];
  const busyIds = { ...latest.busyIds };
  delete busyIds[id];
  commit(
    {
      ...latest,
      servers,
      sessions,
      issues,
      busyIds,
      activeId: latest.activeId === id ? (servers[0]?.id ?? null) : latest.activeId,
    },
    true,
  );
}

export async function connect(id: string) {
  const current = readyState();
  const server = current?.servers.find((item) => item.id === id);
  if (!current || !server || current.busyIds[id]) return;
  const invalid = validateServer(server);
  if (invalid) {
    commit({
      ...current,
      issues: { ...current.issues, [id]: invalid },
    });
    return;
  }

  setBusy(id, true);
  try {
    const snapshot = await createMcpSession(server);
    const latest = readyState();
    if (!latest) return;
    const issues = { ...latest.issues };
    delete issues[id];
    commit(
      {
        ...latest,
        issues,
        sessions: { ...latest.sessions, [id]: snapshot },
        servers: latest.servers.map((item) => (item.id === id ? { ...item, status: "connected" } : item)),
      },
      true,
    );
  } catch (caught) {
    const latest = readyState();
    if (!latest) return;
    commit({
      ...latest,
      issues: {
        ...latest.issues,
        [id]: caught instanceof Error ? caught.message : "연결에 실패했습니다.",
      },
    });
  } finally {
    setBusy(id, false);
  }
}

export async function disconnect(id: string) {
  const current = readyState();
  if (!current || current.busyIds[id]) return;
  setBusy(id, true);
  try {
    const closed = await closeRemote(id);
    if (!closed) return;
    const latest = readyState();
    if (!latest) return;
    const sessions = { ...latest.sessions };
    delete sessions[id];
    commit(
      {
        ...latest,
        sessions,
        servers: latest.servers.map((item) => (item.id === id ? { ...item, status: "disconnected" } : item)),
      },
      true,
    );
  } finally {
    setBusy(id, false);
  }
}

export async function importServers(next: InspectorServer[]) {
  const current = readyState();
  if (!current) return;
  await Promise.all(Object.keys(current.sessions).map((id) => closeRemote(id)));
  const latest = readyState();
  if (!latest) return;
  commit(
    {
      ...latest,
      servers: next,
      sessions: {},
      issues: {},
      busyIds: {},
      activeId: next[0]?.id ?? null,
    },
    true,
  );
}

export function restoreSessions() {
  restorePromise ??= runRestore();
  return restorePromise;
}

async function runRestore() {
  await ensureHydrated();
  const current = readyState();
  if (!current) return;
  const targets = current.servers.filter((server) => current.sessions[server.id] || server.status === "connected");
  if (targets.length === 0) return;

  setBusyMap(targets.map((server) => server.id), true);

  const results = await Promise.all(
    targets.map(async (server) => {
      const cached = getSnapshot().sessions[server.id];
      try {
        const snapshot = await resumeSession(server, cached);
        return { id: server.id, snapshot, error: null };
      } catch (caught) {
        return {
          id: server.id,
          snapshot: null,
          error: caught instanceof Error ? caught.message : "연결에 실패했습니다.",
        };
      }
    }),
  );

  const latest = readyState();
  if (!latest) return;
  const sessions = { ...latest.sessions };
  const issues = { ...latest.issues };
  const busyIds = { ...latest.busyIds };
  const connected = new Map(results.map((result) => [result.id, result] as const));

  for (const result of results) {
    delete busyIds[result.id];
    if (result.snapshot) {
      sessions[result.id] = result.snapshot;
      delete issues[result.id];
      continue;
    }
    delete sessions[result.id];
    if (result.error) issues[result.id] = result.error;
  }

  commit({
    ...latest,
    sessions,
    issues,
    busyIds,
    servers: latest.servers.map((server) => {
      const result = connected.get(server.id);
      if (!result) return server;
      return { ...server, status: result.snapshot ? "connected" : "disconnected" };
    }),
  }, true);
}

async function resumeSession(server: InspectorServer, cached?: SessionSnapshot) {
  if (cached) {
    try {
      const live = await loadMcpSession(cached.sessionId);
      if (live) return live;
    } catch (error) {
      if (!isMissingSession(error)) return cached;
    }
  }
  return createMcpSession(server);
}

async function closeRemote(id: string) {
  const snapshot = getSnapshot().sessions[id];
  if (!snapshot) return true;
  try {
    await deleteMcpSession(snapshot.sessionId);
    return true;
  } catch (error) {
    if (isMissingSession(error)) return true;
    const latest = readyState();
    if (!latest) return false;
    commit({
      ...latest,
      issues: {
        ...latest.issues,
        [id]: error instanceof Error ? error.message : "연결 해제에 실패했습니다.",
      },
    });
    return false;
  }
}

function setBusy(id: string, busy: boolean) {
  const current = getSnapshot();
  const busyIds = { ...current.busyIds };
  if (busy) busyIds[id] = true;
  else delete busyIds[id];
  memory = { ...current, busyIds };
  emit();
}

function setBusyMap(ids: string[], busy: boolean) {
  const current = getSnapshot();
  const busyIds = { ...current.busyIds };
  for (const id of ids) {
    if (busy) busyIds[id] = true;
    else delete busyIds[id];
  }
  memory = { ...current, busyIds };
  emit();
}

function commit(next: InspectorState, immediate = false) {
  const disk = cloneState(next);
  memory = { ...next, ...disk, ready: true };
  emit();
  schedulePersist({ inspector: true, ui: true }, immediate);
}

function readyState() {
  return memory?.ready ? memory : null;
}

function emit() {
  for (const listener of listeners) listener();
}

function isMissingSession(error: unknown) {
  return error instanceof Error && error.message === "세션이 없습니다.";
}
