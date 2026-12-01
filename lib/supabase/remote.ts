import type { ChatLibrary, ChatMessage, ChatRoom, ChatToolCall } from "@/lib/chat/types";
import { parseSessionSnapshot, type InspectorDiskState } from "@/lib/inspector/storage";
import type { InspectorServer, KeyValueRow, SessionSnapshot } from "@/lib/inspector/types";
import { getSupabase } from "@/lib/supabase/browser";
import type { Json } from "@/lib/supabase/database";

export type RemoteAppData = {
  chat: ChatLibrary | null;
  inspector: InspectorDiskState | null;
  initialized: boolean;
};

export async function loadAppData(userId: string): Promise<RemoteAppData> {
  const supabase = getSupabase();
  const [rooms, messages, servers, ui] = await Promise.all([
    supabase.from("chat_rooms").select("*").eq("user_id", userId),
    supabase.from("chat_messages").select("*").eq("user_id", userId).order("position"),
    supabase.from("mcp_servers").select("*").eq("user_id", userId).order("sort_index"),
    supabase.from("user_ui_state").select("*").eq("user_id", userId).maybeSingle(),
  ]);

  throwIf(rooms.error);
  throwIf(messages.error);
  throwIf(servers.error);
  throwIf(ui.error);

  const chat = toChatLibrary(rooms.data ?? [], messages.data ?? [], ui.data?.active_room_id ?? null);
  const inspector = toInspectorState(servers.data ?? [], ui.data?.active_server_id ?? null);

  return {
    chat,
    inspector,
    initialized: Boolean(ui.data),
  };
}

export async function saveAppData(
  userId: string,
  input: {
    chat: ChatLibrary | null;
    inspector: InspectorDiskState | null;
    replaceRoomIds: string[];
    deletedRoomIds: string[];
    persistInspector: boolean;
    persistUi: boolean;
  },
) {
  const supabase = getSupabase();

  if (input.chat && (input.replaceRoomIds.length > 0 || input.deletedRoomIds.length > 0 || input.persistUi)) {
    if (input.chat.rooms.length > 0) {
      const { error } = await supabase.from("chat_rooms").upsert(
        input.chat.rooms.map((room) => ({
          user_id: userId,
          id: room.id,
          title: room.title,
          title_edited: room.titleEdited ?? false,
          created_at: room.createdAt,
          updated_at: room.updatedAt,
        })),
      );
      throwIf(error);
    }

    for (const roomId of input.replaceRoomIds) {
      const room = input.chat.rooms.find((item) => item.id === roomId);
      if (!room) continue;
      await replaceRoomMessages(userId, room);
    }
  }

  if (input.persistUi) {
    const existing = await supabase.from("user_ui_state").select("*").eq("user_id", userId).maybeSingle();
    throwIf(existing.error);
    const { error } = await supabase.from("user_ui_state").upsert({
      user_id: userId,
      active_room_id: input.chat?.activeId || existing.data?.active_room_id || null,
      active_server_id: input.inspector ? input.inspector.activeId : existing.data?.active_server_id ?? null,
    });
    throwIf(error);
  }

  if (input.deletedRoomIds.length > 0) {
    const { error } = await supabase.from("chat_rooms").delete().eq("user_id", userId).in("id", input.deletedRoomIds);
    throwIf(error);
  }

  if (input.persistInspector && input.inspector) {
    const rows = input.inspector.servers.map((server, index) => ({
      user_id: userId,
      id: server.id,
      name: server.name,
      transport: server.transport,
      command: server.command,
      args_text: server.argsText,
      cwd: server.cwd,
      url: server.url,
      env: server.env as Json,
      headers: server.headers as Json,
      status: server.status,
      session: (input.inspector?.sessions[server.id] as Json | undefined) ?? null,
      sort_index: index,
    }));

    if (rows.length > 0) {
      const { error } = await supabase.from("mcp_servers").upsert(rows);
      throwIf(error);
    }

    const keep = input.inspector.servers.map((server) => server.id);
    let query = supabase.from("mcp_servers").delete().eq("user_id", userId);
    if (keep.length > 0) query = query.not("id", "in", inList(keep));
    const { error } = await query;
    throwIf(error);
  }
}

async function replaceRoomMessages(userId: string, room: ChatRoom) {
  const supabase = getSupabase();
  const rows = room.messages.map((message, position) => ({
    user_id: userId,
    id: message.id,
    room_id: room.id,
    role: message.role,
    content: message.content,
    tool_calls: (message.toolCalls as Json | undefined) ?? null,
    position,
    created_at: message.createdAt,
  }));

  if (rows.length > 0) {
    const { error } = await supabase.from("chat_messages").upsert(rows);
    throwIf(error);
  }

  const keep = room.messages.map((message) => message.id);
  let query = supabase.from("chat_messages").delete().eq("user_id", userId).eq("room_id", room.id);
  if (keep.length > 0) query = query.not("id", "in", inList(keep));
  const { error } = await query;
  throwIf(error);
}

function toChatLibrary(
  rooms: { id: string; title: string; title_edited: boolean; created_at: string; updated_at: string }[],
  messages: {
    id: string;
    room_id: string;
    role: string;
    content: string;
    tool_calls: Json | null;
    created_at: string;
  }[],
  activeRoomId: string | null,
): ChatLibrary | null {
  if (rooms.length === 0) return null;

  const byRoom = new Map<string, ChatMessage[]>();
  for (const row of messages) {
    const list = byRoom.get(row.room_id) ?? [];
    list.push(toChatMessage(row));
    byRoom.set(row.room_id, list);
  }

  const mapped: ChatRoom[] = rooms
    .map((room) => ({
      id: room.id,
      title: room.title,
      createdAt: room.created_at,
      updatedAt: room.updated_at,
      titleEdited: room.title_edited,
      messages: byRoom.get(room.id) ?? [],
    }))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  const activeId = mapped.some((room) => room.id === activeRoomId) ? activeRoomId! : mapped[0].id;
  return { activeId, rooms: mapped };
}

function toInspectorState(
  servers: {
    id: string;
    name: string;
    transport: string;
    command: string;
    args_text: string;
    cwd: string;
    url: string;
    env: Json;
    headers: Json;
    status: string;
    session: Json | null;
  }[],
  activeServerId: string | null,
): InspectorDiskState | null {
  if (servers.length === 0) return null;

  const mapped: InspectorServer[] = [];
  const sessions: Record<string, SessionSnapshot> = {};

  for (const row of servers) {
    const session = parseSessionSnapshot(row.session);
    if (session) sessions[row.id] = session;
    mapped.push({
      id: row.id,
      name: row.name,
      transport: row.transport === "http" ? "http" : "stdio",
      command: row.command,
      argsText: row.args_text,
      cwd: row.cwd,
      url: row.url,
      env: asRows(row.env),
      headers: asRows(row.headers),
      status: row.status === "connected" && session ? "connected" : "disconnected",
    });
  }

  const activeId =
    typeof activeServerId === "string" && mapped.some((server) => server.id === activeServerId)
      ? activeServerId
      : (mapped[0]?.id ?? null);

  return { version: 1, activeId, servers: mapped, sessions };
}

function toChatMessage(row: {
  id: string;
  role: string;
  content: string;
  tool_calls: Json | null;
  created_at: string;
}): ChatMessage {
  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    createdAt: row.created_at,
    toolCalls: asToolCalls(row.tool_calls),
  };
}

function asToolCalls(value: Json | null): ChatToolCall[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  return value as ChatToolCall[];
}

function asRows(value: Json): KeyValueRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is KeyValueRow => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return false;
    const record = row as Record<string, unknown>;
    return typeof record.id === "string" && typeof record.key === "string" && typeof record.value === "string";
  });
}

function inList(ids: string[]) {
  return `(${ids.map((id) => `"${id.replaceAll('"', "")}"`).join(",")})`;
}

function throwIf(error: { message: string } | null) {
  if (error) throw error;
}
