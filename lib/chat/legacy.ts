import type { ChatLibrary, ChatMessage, ChatRole, ChatRoom, StoredSession } from "@/lib/chat/types";

export const ROOMS_KEY = "ai-chat-app:rooms";
export const LEGACY_SESSION_KEY = "ai-chat-app:session";

export function readLegacyChatLibrary(): ChatLibrary | null {
  const raw = localStorage.getItem(ROOMS_KEY) ?? "";
  const parsed = raw ? parseLibrary(raw) : null;
  if (parsed) return parsed;

  const session = parseSession(localStorage.getItem(LEGACY_SESSION_KEY));
  if (!session || session.messages.length === 0) return null;

  const room: ChatRoom = {
    id: session.id,
    title: titleFrom(session.messages),
    createdAt: session.updatedAt,
    updatedAt: session.updatedAt,
    messages: session.messages,
  };
  return { activeId: room.id, rooms: [room] };
}

export function clearLegacyChatKeys() {
  localStorage.removeItem(ROOMS_KEY);
  localStorage.removeItem(LEGACY_SESSION_KEY);
}

export function titleFrom(messages: ChatMessage[]) {
  const text = messages
    .find((message) => message.role === "user")
    ?.content.replace(/\s+/g, " ")
    .trim();
  if (!text) return "새 대화";
  return text.length > 28 ? `${text.slice(0, 28)}…` : text;
}

function parseLibrary(raw: string): ChatLibrary | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (!Array.isArray(record.rooms) || typeof record.activeId !== "string") return null;

    const rooms = record.rooms.filter(isRoom);
    if (rooms.length === 0) return null;

    return {
      activeId: rooms.some((room) => room.id === record.activeId) ? record.activeId : rooms[0].id,
      rooms,
    };
  } catch {
    return null;
  }
}

function parseSession(raw: string | null): StoredSession | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isRoom(value: unknown): value is ChatRoom {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.title === "string" &&
    typeof record.createdAt === "string" &&
    typeof record.updatedAt === "string" &&
    (record.titleEdited === undefined || typeof record.titleEdited === "boolean") &&
    Array.isArray(record.messages) &&
    record.messages.every(isChatMessage)
  );
}

function isSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.updatedAt === "string" &&
    Array.isArray(record.messages) &&
    record.messages.every(isChatMessage)
  );
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    isRole(record.role) &&
    typeof record.content === "string" &&
    typeof record.createdAt === "string" &&
    (record.toolCalls === undefined || Array.isArray(record.toolCalls))
  );
}

function isRole(value: unknown): value is ChatRole {
  return value === "user" || value === "assistant";
}
