import { clearLegacyChatKeys, readLegacyChatLibrary } from "@/lib/chat/legacy";
import type { ChatLibrary } from "@/lib/chat/types";
import { clearLegacyInspectorDisk, readLegacyInspectorDisk } from "@/lib/inspector/storage";
import type { InspectorDiskState } from "@/lib/inspector/storage";
import { loadAppData, saveAppData } from "@/lib/supabase/remote";
import { requireUserId } from "@/lib/supabase/session";

const DEBOUNCE_MS = 400;
const SAVE_ERROR = "데이터를 저장하지 못했습니다.";

type ChatStore = {
  apply: (library: ChatLibrary, error: string | null) => void;
  get: () => ChatLibrary | null;
  setError: (error: string | null) => void;
  reset: () => void;
};

type InspectorStore = {
  apply: (state: InspectorDiskState, error: string | null) => void;
  get: () => InspectorDiskState | null;
  setError: (error: string | null) => void;
  reset: () => void;
};

type PersistFlags = {
  rooms: boolean;
  messages: Set<string>;
  deletedRooms: Set<string>;
  inspector: boolean;
  ui: boolean;
};

const emptyFlags = (): PersistFlags => ({
  rooms: false,
  messages: new Set(),
  deletedRooms: new Set(),
  inspector: false,
  ui: false,
});

let chatStore: ChatStore | null = null;
let inspectorStore: InspectorStore | null = null;
let hydratePromise: Promise<void> | null = null;
let hydrated = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;
let flags = emptyFlags();
let listening = false;

export function registerChatStore(store: ChatStore) {
  chatStore = store;
}

export function registerInspectorStore(store: InspectorStore) {
  inspectorStore = store;
}

export async function ensureHydrated() {
  listenForUnload();
  await Promise.all([import("@/lib/chat/storage"), import("@/lib/inspector/store")]);
  hydratePromise ??= hydrate();
  return hydratePromise;
}

export function handleAuthEvent(event: "SIGNED_IN" | "SIGNED_OUT") {
  if (event === "SIGNED_OUT") {
    resetHydration();
    return;
  }
  resetHydration();
  void ensureHydrated();
}

export function schedulePersist(
  patch: {
    rooms?: boolean;
    messages?: string;
    deletedRoom?: string;
    inspector?: boolean;
    ui?: boolean;
  },
  immediate = false,
) {
  if (!hydrated) return;
  if (patch.rooms) flags.rooms = true;
  if (patch.messages) flags.messages.add(patch.messages);
  if (patch.deletedRoom) flags.deletedRooms.add(patch.deletedRoom);
  if (patch.inspector) flags.inspector = true;
  if (patch.ui) flags.ui = true;

  if (immediate) {
    void flushPersist();
    return;
  }

  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushPersist();
  }, DEBOUNCE_MS);
}

export function flushPersist() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!hydrated) return Promise.resolve();
  flushing ??= runFlush().finally(() => {
    flushing = null;
    if (hasFlags(flags)) void flushPersist();
  });
  return flushing;
}

function resetHydration() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  hydrated = false;
  hydratePromise = null;
  flags = emptyFlags();
  chatStore?.reset();
  inspectorStore?.reset();
}

async function hydrate() {
  try {
    const userId = await requireUserId();
    const remote = await loadAppData(userId);
    const legacyChat = readLegacyChatLibrary();
    const legacyInspector = readLegacyInspectorDisk();

    const chat = remote.chat ?? legacyChat ?? emptyChat();
    const inspector = remote.inspector
      ? remote.inspector
      : !remote.initialized && legacyInspector
        ? legacyInspector
        : emptyInspector();

    chatStore?.apply(chat, null);
    inspectorStore?.apply(inspector, null);
    hydrated = true;

    const importedChat = !remote.chat && Boolean(legacyChat);
    const importedInspector = !remote.initialized && !remote.inspector && Boolean(legacyInspector);
    const seeded = !remote.initialized || importedChat || importedInspector || !remote.chat;

    if (seeded) {
      flags = {
        rooms: true,
        messages: new Set(chat.rooms.map((room) => room.id)),
        deletedRooms: new Set(),
        inspector: true,
        ui: true,
      };
      await flushPersist();
    }

    clearLegacyChatKeys();
    clearLegacyInspectorDisk();
  } catch (error) {
    const message = toHydrateError(error);
    chatStore?.apply(emptyChat(), message);
    inspectorStore?.apply(emptyInspector(), message);
    hydrated = false;
  }
}

async function runFlush() {
  const current = flags;
  flags = emptyFlags();
  const chat = chatStore?.get() ?? null;
  const inspector = inspectorStore?.get() ?? null;
  if (!chat && !inspector) return;

  try {
    const userId = await requireUserId();
    await saveAppData(userId, {
      chat,
      inspector,
      replaceRoomIds: [...current.messages],
      deletedRoomIds: [...current.deletedRooms],
      persistInspector: current.inspector,
      persistUi: current.ui || current.rooms || current.inspector,
    });
    chatStore?.setError(null);
    inspectorStore?.setError(null);
  } catch {
    chatStore?.setError(SAVE_ERROR);
    inspectorStore?.setError(SAVE_ERROR);
    flags = mergeFlags(current, flags);
  }
}

function listenForUnload() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pagehide", () => {
    void flushPersist();
  });
}

function emptyChat(): ChatLibrary {
  const now = new Date().toISOString();
  const room = {
    id: crypto.randomUUID(),
    title: "새 대화",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  return { activeId: room.id, rooms: [room] };
}

function emptyInspector(): InspectorDiskState {
  return { version: 1, activeId: null, servers: [], sessions: {} };
}

function hasFlags(value: PersistFlags) {
  return value.rooms || value.inspector || value.ui || value.messages.size > 0 || value.deletedRooms.size > 0;
}

function mergeFlags(left: PersistFlags, right: PersistFlags): PersistFlags {
  return {
    rooms: left.rooms || right.rooms,
    messages: new Set([...left.messages, ...right.messages]),
    deletedRooms: new Set([...left.deletedRooms, ...right.deletedRooms]),
    inspector: left.inspector || right.inspector,
    ui: left.ui || right.ui,
  };
}

function toHydrateError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return message || "데이터를 불러오지 못했습니다.";
}
