import { titleFrom } from "@/lib/chat/legacy";
import type { ChatLibrary, ChatMessage, ChatRoom, ChatRoomSummary } from "@/lib/chat/types";
import { ensureHydrated, flushPersist, registerChatStore, schedulePersist } from "@/lib/supabase/hydrate";

const TITLE_LIMIT = 28;

export type ChatSnapshot = {
  ready: boolean;
  activeId: string;
  rooms: ChatRoomSummary[];
  messages: ChatMessage[];
  storageError: string | null;
};

const SERVER_SNAPSHOT: ChatSnapshot = {
  ready: false,
  activeId: "",
  rooms: [],
  messages: [],
  storageError: null,
};

let library: ChatLibrary | null = null;
let snapshot: ChatSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

registerChatStore({
  apply: (next, error) => {
    library = next;
    snapshot = toSnapshot(next, error, true);
    emit();
  },
  get: () => library,
  setError: (error) => {
    if (!library) return;
    snapshot = toSnapshot(library, error, true);
    emit();
  },
  reset: () => {
    library = null;
    snapshot = SERVER_SNAPSHOT;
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

export function getSnapshot(): ChatSnapshot {
  return snapshot;
}

export function getServerSnapshot(): ChatSnapshot {
  return SERVER_SNAPSHOT;
}

export function createRoom() {
  const current = readLibrary();
  if (!current) return "";
  const active = current.rooms.find((room) => room.id === current.activeId);
  if (active && active.messages.length === 0 && !active.titleEdited) return active.id;

  const room = emptyRoom();
  writeLibrary({ activeId: room.id, rooms: [room, ...current.rooms] }, { rooms: true, ui: true }, true);
  return room.id;
}

export function selectRoom(id: string) {
  const current = readLibrary();
  if (!current || current.activeId === id || !current.rooms.some((room) => room.id === id)) return;
  writeLibrary({ ...current, activeId: id }, { ui: true }, true);
}

export function deleteRoom(id: string) {
  const current = readLibrary();
  if (!current) return;
  const rooms = current.rooms.filter((room) => room.id !== id);

  if (rooms.length === 0) {
    const room = emptyRoom();
    writeLibrary({ activeId: room.id, rooms: [room] }, { rooms: true, ui: true, deletedRoom: id }, true);
    return;
  }

  writeLibrary(
    {
      activeId: current.activeId === id ? rooms[0].id : current.activeId,
      rooms,
    },
    { rooms: true, ui: true, deletedRoom: id },
    true,
  );
}

export function renameRoom(id: string, title: string) {
  const nextTitle = title.trim().replace(/\s+/g, " ");
  if (!nextTitle) return;

  const current = readLibrary();
  if (!current || !current.rooms.some((room) => room.id === id)) return;

  const limited = nextTitle.length > TITLE_LIMIT ? nextTitle.slice(0, TITLE_LIMIT) : nextTitle;
  writeLibrary(
    {
      ...current,
      rooms: current.rooms.map((room) =>
        room.id === id ? { ...room, title: limited, titleEdited: true } : room,
      ),
    },
    { rooms: true },
    true,
  );
}

export function updateRoomMessages(roomId: string, messages: ChatMessage[]) {
  const current = readLibrary();
  if (!current || !current.rooms.some((room) => room.id === roomId)) return;

  const updatedAt = new Date().toISOString();
  const rooms = current.rooms
    .map((room) =>
      room.id === roomId
        ? {
            ...room,
            messages,
            title: room.titleEdited ? room.title : titleFrom(messages),
            updatedAt,
          }
        : room,
    )
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  writeLibrary({ activeId: current.activeId, rooms }, { rooms: true, messages: roomId });
}

export function readRoomMessages(roomId: string) {
  return library?.rooms.find((room) => room.id === roomId)?.messages ?? [];
}

export function flushChatPersist() {
  return flushPersist();
}

function readLibrary() {
  return snapshot.ready ? library : null;
}

function writeLibrary(
  next: ChatLibrary,
  patch: { rooms?: boolean; messages?: string; deletedRoom?: string; ui?: boolean },
  immediate = false,
) {
  library = next;
  snapshot = toSnapshot(next, snapshot.storageError, true);
  emit();
  schedulePersist(patch, immediate);
}

function toSnapshot(data: ChatLibrary, storageError: string | null, ready: boolean): ChatSnapshot {
  const active = data.rooms.find((room) => room.id === data.activeId) ?? data.rooms[0];

  return {
    ready,
    activeId: active?.id ?? "",
    rooms: data.rooms.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),
    messages: active?.messages ?? [],
    storageError,
  };
}

function emptyRoom(): ChatRoom {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "새 대화",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function emit() {
  for (const listener of listeners) listener();
}
