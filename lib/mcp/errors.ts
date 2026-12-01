import { SdkHttpError } from "@modelcontextprotocol/client";

import { mapStatusToChatError, type ChatErrorCode } from "@/lib/chat/errors";

export type McpErrorCode = ChatErrorCode | "NOT_FOUND";

export type McpErrorBody = {
  code: McpErrorCode;
  message: string;
  retryable: boolean;
};

export type McpErrorDefinition = McpErrorBody & {
  status: number;
};

const ERRORS: Record<McpErrorCode, McpErrorDefinition> = {
  UNAUTHORIZED: {
    code: "UNAUTHORIZED",
    message: "원격 서버가 인증을 거부했습니다.",
    retryable: false,
    status: 401,
  },
  FORBIDDEN: {
    code: "FORBIDDEN",
    message: "원격 서버가 요청을 거부했습니다.",
    retryable: false,
    status: 403,
  },
  RATE_LIMITED: {
    code: "RATE_LIMITED",
    message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    retryable: true,
    status: 429,
  },
  UPSTREAM_ERROR: {
    code: "UPSTREAM_ERROR",
    message: "MCP 서버 요청에 실패했습니다.",
    retryable: true,
    status: 502,
  },
  BAD_REQUEST: {
    code: "BAD_REQUEST",
    message: "요청을 확인해 주세요.",
    retryable: false,
    status: 400,
  },
  CONFIG_ERROR: {
    code: "CONFIG_ERROR",
    message: "서버 설정이 올바르지 않습니다.",
    retryable: false,
    status: 500,
  },
  NOT_FOUND: {
    code: "NOT_FOUND",
    message: "세션이 없습니다.",
    retryable: false,
    status: 404,
  },
};

export function mcpError(code: McpErrorCode, message?: string): McpErrorDefinition {
  const error = ERRORS[code];
  return message ? { ...error, message } : error;
}

export class McpRequestError extends Error {
  readonly definition: McpErrorDefinition;

  constructor(definition: McpErrorDefinition) {
    super(definition.message);
    this.name = "McpRequestError";
    this.definition = definition;
  }
}

export function fail(code: McpErrorCode, message?: string): never {
  throw new McpRequestError(mcpError(code, message));
}

export function toMcpError(error: unknown, fallback?: string) {
  if (error instanceof McpRequestError) return error.definition;
  return mapMcpError(error, fallback);
}

export function jsonError(error: McpErrorDefinition) {
  return Response.json(
    { code: error.code, message: error.message, retryable: error.retryable } satisfies McpErrorBody,
    { status: error.status },
  );
}

export function httpStatus(error: unknown) {
  if (error instanceof SdkHttpError) return error.status;
  if (typeof error === "object" && error && "status" in error && typeof error.status === "number") {
    return error.status;
  }
  return undefined;
}

export function mapMcpError(error: unknown, fallback = "MCP 서버 요청에 실패했습니다.") {
  const status = httpStatus(error);
  if (status === 401 || status === 403 || status === 429) {
    const mapped = mapStatusToChatError(status);
    return mcpError(mapped.code, ERRORS[mapped.code].message);
  }
  if (status !== undefined && status >= 500) return mcpError("UPSTREAM_ERROR");
  const message = error instanceof Error && error.message.trim() ? error.message : fallback;
  return mcpError("UPSTREAM_ERROR", message);
}

export function isMcpErrorBody(value: unknown): value is McpErrorBody {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.code === "string" && typeof record.message === "string" && typeof record.retryable === "boolean";
}
