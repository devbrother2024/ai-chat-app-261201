import type { ChatRequestMessage, ChatRole } from "@/lib/chat/types";

const MAX_MESSAGES = 40;
const MAX_CONTENT_LENGTH = 16_000;
const MAX_SESSION_IDS = 12;

export type ChatStreamRequest = {
  messages: ChatRequestMessage[];
  sessionIds: string[];
};

export function parseChatRequest(body: unknown): ChatStreamRequest | null {
  const messages = parseChatMessages(body);
  if (!messages) return null;
  return { messages, sessionIds: parseSessionIds(body) };
}

export function parseChatMessages(body: unknown): ChatRequestMessage[] | null {
  if (!body || typeof body !== "object" || !("messages" in body)) return null;

  const messages = (body as { messages: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return null;
  }

  const parsed: ChatRequestMessage[] = [];

  for (const message of messages) {
    if (!message || typeof message !== "object") return null;
    const role = (message as { role?: unknown }).role;
    const content = (message as { content?: unknown }).content;
    if (!isRole(role) || typeof content !== "string") return null;

    const text = content.trim();
    if (!text || text.length > MAX_CONTENT_LENGTH) return null;
    parsed.push({ role, content: text });
  }

  if (parsed[0]?.role !== "user" || parsed.at(-1)?.role !== "user") return null;
  if (!alternates(parsed)) return null;

  return parsed;
}

function parseSessionIds(body: unknown): string[] {
  if (!body || typeof body !== "object" || !("sessionIds" in body)) return [];
  const value = (body as { sessionIds?: unknown }).sessionIds;
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_SESSION_IDS) return [];

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") return [];
    const id = item.trim();
    if (!id || id.length > 80 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

function isRole(value: unknown): value is ChatRole {
  return value === "user" || value === "assistant";
}

function alternates(messages: ChatRequestMessage[]) {
  return messages.every((message, index) => {
    if (index === 0) return message.role === "user";
    return message.role !== messages[index - 1]?.role;
  });
}
