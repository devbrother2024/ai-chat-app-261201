"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  addServer,
  connect,
  disconnect,
  getServerSnapshot,
  getSnapshot,
  importServers,
  removeServer,
  restoreSessions,
  selectServer,
  subscribe,
  updateServer,
} from "@/lib/inspector/store";

export function useInspector() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    void restoreSessions();
  }, []);

  return {
    ...state,
    selectServer,
    addServer,
    updateServer,
    removeServer,
    connect,
    disconnect,
    importServers,
  };
}
