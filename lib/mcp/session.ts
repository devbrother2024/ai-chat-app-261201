import type { Client } from "@modelcontextprotocol/client";

import { argumentLines, rowsToRecord, validateServer } from "@/lib/inspector/servers";
import type { InspectorServer } from "@/lib/inspector/types";
import { readCatalog, serverIdentity, type SessionSnapshot } from "@/lib/mcp/catalog";
import { connectHttp, connectStdio, disconnectClient, type ConnectedClient } from "@/lib/mcp/connect";
import { fail } from "@/lib/mcp/errors";

type StoredSession = ConnectedClient & {
  closing: boolean;
};

const globalForSessions = globalThis as typeof globalThis & {
  __mcpSessions?: Map<string, StoredSession>;
};

const sessions = (globalForSessions.__mcpSessions ??= new Map<string, StoredSession>());

export async function openSession(server: InspectorServer): Promise<SessionSnapshot> {
  const invalid = validateServer(server);
  if (invalid) fail("BAD_REQUEST", invalid);

  const env = rowsToRecord(server.env);
  if (!env.ok) fail("BAD_REQUEST", `환경 변수: ${env.error}`);
  const headers = rowsToRecord(server.headers);
  if (!headers.ok) fail("BAD_REQUEST", `헤더: ${headers.error}`);

  const connected =
    server.transport === "stdio"
      ? await connectStdio({
          command: server.command.trim(),
          args: argumentLines(server.argsText),
          cwd: server.cwd.trim() || undefined,
          env: env.value,
        })
      : await connectHttp({
          url: new URL(server.url.trim()),
          headers: headers.value,
        });

  const sessionId = crypto.randomUUID();
  const stored: StoredSession = { ...connected, closing: false };
  stored.transport.onclose = () => {
    if (!stored.closing) sessions.delete(sessionId);
  };
  sessions.set(sessionId, stored);

  try {
    const catalog = await readCatalog(connected.client);
    return {
      sessionId,
      serverVersion: serverIdentity(connected.client),
      instructions: connected.client.getInstructions(),
      ...catalog,
    };
  } catch (error) {
    await closeSession(sessionId).catch(() => undefined);
    throw error;
  }
}

export async function readSession(sessionId: string): Promise<SessionSnapshot | null> {
  const session = sessions.get(sessionId);
  if (!session) return null;
  const catalog = await readCatalog(session.client);
  return {
    sessionId,
    serverVersion: serverIdentity(session.client),
    instructions: session.client.getInstructions(),
    ...catalog,
  };
}

export async function closeSession(sessionId: string) {
  const session = sessions.get(sessionId);
  if (!session) return false;
  session.closing = true;
  sessions.delete(sessionId);
  await disconnectClient(session).catch(() => undefined);
  return true;
}

export function getSessionClient(sessionId: string): Client | null {
  return sessions.get(sessionId)?.client ?? null;
}

export function sessionClient(sessionId: string): Client {
  const client = getSessionClient(sessionId);
  if (!client) fail("NOT_FOUND");
  return client;
}
