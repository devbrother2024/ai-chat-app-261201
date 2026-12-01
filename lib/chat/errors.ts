export type ChatErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "BAD_REQUEST"
  | "CONFIG_ERROR";

export type ChatErrorBody = {
  code: ChatErrorCode;
  message: string;
  retryable: boolean;
};

type ChatErrorDefinition = ChatErrorBody & {
  status: number;
};

const ERRORS = {
  UNAUTHORIZED: {
    code: "UNAUTHORIZED",
    message: "API 키가 유효하지 않습니다.",
    retryable: false,
    status: 401,
  },
  FORBIDDEN: {
    code: "FORBIDDEN",
    message: "모델 요청이 거부되었습니다.",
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
    message: "모델 응답을 가져오지 못했습니다. 다시 시도해 주세요.",
    retryable: true,
    status: 502,
  },
  BAD_REQUEST: {
    code: "BAD_REQUEST",
    message: "메시지를 확인해 주세요.",
    retryable: false,
    status: 400,
  },
  CONFIG_ERROR: {
    code: "CONFIG_ERROR",
    message: "서버에 Gemini 설정이 없습니다.",
    retryable: false,
    status: 500,
  },
} as const satisfies Record<ChatErrorCode, ChatErrorDefinition>;

export function chatError(code: ChatErrorCode): ChatErrorDefinition {
  return ERRORS[code];
}

export function mapStatusToChatError(status: number): ChatErrorDefinition {
  if (status === 401) return ERRORS.UNAUTHORIZED;
  if (status === 403) return ERRORS.FORBIDDEN;
  if (status === 429) return ERRORS.RATE_LIMITED;
  if (status >= 500) return ERRORS.UPSTREAM_ERROR;
  return ERRORS.BAD_REQUEST;
}

export function toChatErrorBody(error: ChatErrorDefinition): ChatErrorBody {
  return {
    code: error.code,
    message: error.message,
    retryable: error.retryable,
  };
}

export function isChatErrorBody(value: unknown): value is ChatErrorBody {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.code === "string" &&
    typeof record.message === "string" &&
    typeof record.retryable === "boolean" &&
    record.code in ERRORS
  );
}
