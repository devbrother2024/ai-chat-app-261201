"use client";

import { useRef, useState, useSyncExternalStore } from "react";

import {
  chatError,
  isChatErrorBody,
  mapStatusToChatError,
  toChatErrorBody,
  type ChatErrorBody,
} from "@/lib/chat/errors";
import { readSse } from "@/lib/chat/sse";
import {
  createRoom,
  deleteRoom,
  flushChatPersist,
  getServerSnapshot,
  getSnapshot,
  readRoomMessages,
  renameRoom,
  selectRoom,
  subscribe,
  updateRoomMessages,
} from "@/lib/chat/storage";
import type { ChatMessage, ChatToolCall } from "@/lib/chat/types";
import { connectedSessionIds, restoreSessions } from "@/lib/inspector/store";
import { authHeaders } from "@/lib/supabase/auth-fetch";

type ChatStatus = "idle" | "waiting" | "streaming";

export function useChat() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [error, setError] = useState<ChatErrorBody | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const pendingRef = useRef(false);

  const storageError: ChatErrorBody | null = snapshot.storageError
    ? {
        code: "UPSTREAM_ERROR",
        message: snapshot.storageError,
        retryable: false,
      }
    : null;

  async function send(text: string) {
    const content = text.trim();
    if (!snapshot.ready || !content || status !== "idle" || pendingRef.current) return;

    const roomId = snapshot.activeId || createRoom();
    const history = [
      ...snapshot.messages,
      {
        id: crypto.randomUUID(),
        role: "user" as const,
        content,
        createdAt: new Date().toISOString(),
      },
    ];
    updateRoomMessages(roomId, history);
    await stream(roomId, history);
  }

  function retry() {
    if (!snapshot.ready || status !== "idle" || !error?.retryable || pendingRef.current || !snapshot.activeId) return;
    const history =
      snapshot.messages.at(-1)?.role === "assistant" ? snapshot.messages.slice(0, -1) : snapshot.messages;
    if (history.at(-1)?.role !== "user") return;
    updateRoomMessages(snapshot.activeId, history);
    void stream(snapshot.activeId, history);
  }

  function stop() {
    abortRef.current?.abort();
  }

  function startRoom() {
    if (!snapshot.ready) return;
    cancelStream();
    createRoom();
  }

  function openRoom(id: string) {
    if (!snapshot.ready || id === snapshot.activeId) return;
    cancelStream();
    selectRoom(id);
  }

  function removeRoom(id: string) {
    if (!snapshot.ready) return;
    if (id === snapshot.activeId) cancelStream();
    deleteRoom(id);
  }

  function rename(id: string, title: string) {
    if (!snapshot.ready) return;
    renameRoom(id, title);
  }

  function cancelStream() {
    generationRef.current += 1;
    pendingRef.current = false;
    abortRef.current?.abort();
    setError(null);
    setStatus("idle");
  }

  async function stream(roomId: string, history: ChatMessage[]) {
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    pendingRef.current = true;
    setStatus("waiting");
    setError(null);

    const isCurrent = () => generationRef.current === generation && !controller.signal.aborted;
    let assistantId: string | null = null;

    try {
      await restoreSessions();
      if (!isCurrent()) return;

      const requestHistory = history
        .filter((message) => message.content.trim() || (message.toolCalls?.length ?? 0) > 0)
        .map((message) => ({
          role: message.role,
          content: message.content.trim() || "(도구를 사용했습니다.)",
        }));
      if (requestHistory[0]?.role !== "user" || requestHistory.at(-1)?.role !== "user") {
        setError(toChatErrorBody(chatError("BAD_REQUEST")));
        return;
      }

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: await authHeaders({
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        }),
        body: JSON.stringify({
          messages: requestHistory,
          sessionIds: connectedSessionIds(),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        if (isCurrent()) setError(await readError(response));
        return;
      }

      await readSse(response, (message) => {
        if (!isCurrent()) return;

        if (message.event === "delta") {
          const text = readDelta(message.data);
          if (!text) return;
          assistantId = appendAssistant(roomId, assistantId, text);
          setStatus("streaming");
          return;
        }

        if (message.event === "tool") {
          const tool = readTool(message.data);
          if (!tool) return;
          assistantId = upsertToolCall(roomId, assistantId, tool);
          setStatus("streaming");
          return;
        }

        if (message.event === "error") {
          setError(readStreamError(message.data));
        }
      });
    } catch (cause) {
      if (!isCurrent() || isAbortError(cause)) return;
      setError(toChatErrorBody(chatError("UPSTREAM_ERROR")));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (generationRef.current === generation) {
        pendingRef.current = false;
        setStatus("idle");
      }
      void flushChatPersist();
    }
  }

  return {
    ready: snapshot.ready,
    activeId: snapshot.activeId,
    rooms: snapshot.rooms,
    messages: snapshot.messages,
    status,
    error: error ?? storageError,
    send,
    retry,
    stop,
    startRoom,
    openRoom,
    removeRoom,
    rename,
  };
}

function appendAssistant(roomId: string, assistantId: string | null, text: string) {
  const current = readRoomMessages(roomId);

  if (!assistantId) {
    const id = crypto.randomUUID();
    updateRoomMessages(roomId, [
      ...current,
      {
        id,
        role: "assistant",
        content: text,
        createdAt: new Date().toISOString(),
      },
    ]);
    return id;
  }

  updateRoomMessages(
    roomId,
    current.map((message) =>
      message.id === assistantId ? { ...message, content: message.content + text } : message,
    ),
  );
  return assistantId;
}

function upsertToolCall(roomId: string, assistantId: string | null, tool: ChatToolCall) {
  const current = readRoomMessages(roomId);

  if (!assistantId) {
    const id = crypto.randomUUID();
    updateRoomMessages(roomId, [
      ...current,
      {
        id,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
        toolCalls: [tool],
      },
    ]);
    return id;
  }

  updateRoomMessages(
    roomId,
    current.map((message) => {
      if (message.id !== assistantId) return message;
      const toolCalls = message.toolCalls ?? [];
      const index = toolCalls.findIndex((item) => item.id === tool.id);
      return {
        ...message,
        toolCalls: index === -1 ? [...toolCalls, tool] : toolCalls.map((item, at) => (at === index ? { ...item, ...tool } : item)),
      };
    }),
  );
  return assistantId;
}

async function readError(response: Response): Promise<ChatErrorBody> {
  try {
    const payload: unknown = await response.json();
    if (isChatErrorBody(payload)) return payload;
  } catch {
    // Fall through to the status map.
  }
  return toChatErrorBody(mapStatusToChatError(response.status));
}

function readDelta(data: string) {
  try {
    const payload: unknown = JSON.parse(data);
    if (!payload || typeof payload !== "object" || !("text" in payload)) return null;
    const text = (payload as { text: unknown }).text;
    return typeof text === "string" && text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

function readTool(data: string): ChatToolCall | null {
  try {
    const payload: unknown = JSON.parse(data);
    if (!payload || typeof payload !== "object") return null;
    const record = payload as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.name !== "string") return null;
    if (record.status !== "running" && record.status !== "done" && record.status !== "error") return null;
    return {
      id: record.id,
      name: record.name,
      serverName: typeof record.serverName === "string" ? record.serverName : undefined,
      arguments: isRecord(record.arguments) ? record.arguments : {},
      status: record.status,
      result: record.result,
      error: typeof record.error === "string" ? record.error : undefined,
    };
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStreamError(data: string): ChatErrorBody {
  try {
    const payload: unknown = JSON.parse(data);
    if (isChatErrorBody(payload)) return payload;
  } catch {
    // Use the generic upstream error below.
  }
  return toChatErrorBody(chatError("UPSTREAM_ERROR"));
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}
