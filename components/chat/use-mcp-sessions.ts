"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  connectedMcpSessionsFrom,
  getServerSnapshot,
  getSnapshot,
  restoreSessions,
  subscribe,
} from "@/lib/inspector/store";

export function useMcpSessions() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    void restoreSessions();
  }, []);

  const connected = connectedMcpSessionsFrom(state);
  return {
    connected,
    sessionIds: connected.map(({ session }) => session.sessionId),
    toolCount: connected.reduce((count, { session }) => count + session.tools.length, 0),
    restoring: connected.some(({ server }) => state.busyIds[server.id]),
  };
}
