export type SseMessage = {
  event: string;
  data: string;
};

export async function readSse(
  response: Response,
  onEvent: (message: SseMessage) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("응답 스트림이 없습니다.");
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = drain(buffer, onEvent);
    }
  } finally {
    reader.releaseLock();
  }
}

function drain(buffer: string, onEvent: (message: SseMessage) => void) {
  const chunks = buffer.split("\n\n");
  const rest = chunks.pop() ?? "";

  for (const chunk of chunks) {
    if (!chunk.trim()) continue;

    let event = "message";
    const data: string[] = [];

    for (const line of chunk.split("\n")) {
      if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        data.push(line.slice("data:".length).trimStart());
      }
    }

    if (data.length > 0) {
      onEvent({ event, data: data.join("\n") });
    }
  }

  return rest;
}
