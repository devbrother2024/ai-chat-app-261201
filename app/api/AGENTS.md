# Route Handler

브라우저가 Gemini와 MCP에 닿는 유일한 입구다. 핸들러는 인증과 입출력만 하고, 모델 루프와 연결은 `lib/chat`, `lib/mcp`에 둔다.

## Tech Stack & Constraints

- Next.js 16 App Router Route Handler. `params`는 `Promise`로 받는다.
- 채팅은 `@google/genai`를 이 계층에서 생성한다. MCP는 `@modelcontextprotocol/client`를 Route에서 직접 다루지 않고 `lib/mcp`를 호출한다.
- 테스트 스크립트는 없다. 변경 후 `pnpm exec tsc --noEmit`와 `pnpm lint`로 확인한다.

## Implementation Patterns

- 모든 핸들러의 첫 동작은 `getRequestUser`다. 실패하면 `unauthorizedResponse()`를 그대로 반환한다.
- JSON 본문 파싱 실패는 400 `BAD_REQUEST`다. 채팅은 `chatError`, MCP는 `mcpError`와 `jsonError`를 쓴다.
- MCP 핸들러의 성공·실패 응답은 `mcpResponse`로 감싼다. 새 MCP 경로도 이 래퍼를 재사용한다.
- 채팅 `POST /api/chat/stream`만 SSE다. 이벤트 프레임은 `event: <name>\ndata: <json>\n\n`. 헤더는 `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`.
- 스트림 시작 전에 설정이 없으면 `CONFIG_ERROR`를 JSON으로 반환한다. 키는 `GEMINI_API_KEY`, 모델은 `GEMINI_MODEL` 다음 `LLM_MODEL`이다.
- `request.signal`이 abort면 에러 이벤트를 보내지 않고 종료한다. 그 외 Gemini 실패는 `error` 이벤트로 보내고 `console.error`에 상태와 메시지만 남긴다.
- 동적 세션 경로는 `app/api/mcp/sessions/[id]/...`다. 도구·리소스·프롬프트 호출은 POST, 세션 종료는 DELETE다.

## Local Golden Rules

### Do

- 핸들러를 얇게 유지하고 프로토콜 분기는 `lib/mcp`, 턴 루프는 `lib/chat/run-turn`에 둔다.
- 에러 JSON은 `{ code, message, retryable }`만 반환한다. 스택과 원문 예외를 응답에 넣지 않는다.

### Don't

- 핸들러에서 Supabase service role이나 사용자 데이터 쓰기를 추가하지 않는다. 영속화는 브라우저의 publishable 클라이언트다.
- SSE 응답에 `Connection: keep-alive`를 붙이거나 스트림을 버퍼링하는 압축 설정을 넣지 않는다.
