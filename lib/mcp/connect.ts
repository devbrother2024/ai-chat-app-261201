import {
  Client,
  SSEClientTransport,
  StreamableHTTPClientTransport,
  type Transport,
} from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import type { Stream } from "node:stream";

import { httpStatus } from "@/lib/mcp/errors";

const CLIENT_INFO = { name: "ai-chat-app", version: "0.1.0" } as const;

export type ConnectedClient = {
  client: Client;
  transport: Transport;
};

export type StdioConnectInput = {
  command: string;
  args: string[];
  cwd?: string;
  env: Record<string, string>;
};

export type HttpConnectInput = {
  url: URL;
  headers: Record<string, string>;
};

export async function connectStdio(input: StdioConnectInput): Promise<ConnectedClient> {
  const transport = new StdioClientTransport({
    command: input.command,
    args: input.args,
    cwd: input.cwd,
    env: { ...getDefaultEnvironment(), ...input.env },
    stderr: "pipe",
  });
  const stderr = collectStderr(transport.stderr);
  const client = new Client(CLIENT_INFO);
  try {
    await client.connect(transport);
    return { client, transport };
  } catch (error) {
    await client.close().catch(() => undefined);
    throw wrapConnectError(error, stderr());
  }
}

export async function connectHttp(input: HttpConnectInput): Promise<ConnectedClient> {
  const requestInit = { headers: input.headers };
  const streamable = new StreamableHTTPClientTransport(input.url, { requestInit });
  const client = new Client(CLIENT_INFO);
  try {
    await client.connect(streamable);
    return { client, transport: streamable };
  } catch (error) {
    await client.close().catch(() => undefined);
    const status = httpStatus(error);
    if (status !== 400 && status !== 404 && status !== 405) throw error;
  }

  const sse = new SSEClientTransport(input.url, { requestInit });
  const fallback = new Client(CLIENT_INFO);
  try {
    await fallback.connect(sse);
    return { client: fallback, transport: sse };
  } catch (error) {
    await fallback.close().catch(() => undefined);
    throw error;
  }
}

export async function disconnectClient({ client, transport }: ConnectedClient) {
  if (transport instanceof StreamableHTTPClientTransport) {
    await transport.terminateSession().catch(() => undefined);
  }
  await client.close();
}

function collectStderr(stream: Stream | null) {
  const chunks: string[] = [];
  if (!stream || typeof stream.on !== "function") return () => "";
  stream.on("data", (chunk: Buffer | string) => {
    chunks.push(typeof chunk === "string" ? chunk : chunk.toString("utf8"));
    if (chunks.length > 40) chunks.splice(0, chunks.length - 40);
  });
  return () => chunks.join("").trim().slice(-2000);
}

function wrapConnectError(error: unknown, stderr = "") {
  const message = error instanceof Error && error.message.trim() ? error.message : "MCP 서버에 연결하지 못했습니다.";
  const detail = stderr ? `${message}\n${stderr}` : message;
  return new Error(detail, { cause: error });
}
