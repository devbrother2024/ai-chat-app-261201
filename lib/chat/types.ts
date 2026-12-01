export type ChatRole = "user" | "assistant";

export type ChatToolCallStatus = "running" | "done" | "error";

export type ChatToolCall = {
  id: string;
  name: string;
  serverName?: string;
  arguments: Record<string, unknown>;
  status: ChatToolCallStatus;
  result?: unknown;
  error?: string;
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  toolCalls?: ChatToolCall[];
};

export type ChatRequestMessage = {
  role: ChatRole;
  content: string;
};

export type StoredSession = {
  id: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type ChatRoom = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  titleEdited?: boolean;
};

export type ChatLibrary = {
  activeId: string;
  rooms: ChatRoom[];
};

export type ChatRoomSummary = {
  id: string;
  title: string;
  updatedAt: string;
};
