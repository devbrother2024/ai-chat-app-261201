# 채팅 턴

한 번의 사용자 전송을 Gemini 스트림과 MCP 도구 호출로 끝내는 서버 로직, 그리고 그 SSE를 소비하는 클라이언트 계약이다. 화면은 `components/chat`에 둔다.

## Tech Stack & Constraints

- 모델 SDK는 서버의 `@google/genai`만 사용한다. `automaticFunctionCalling`은 끈다.
- 클라이언트는 `/api/chat/stream`을 `fetch`와 `readSse`로만 읽는다.
- 방과 메시지의 메모리 원본은 `lib/chat/storage`다. 디스크는 `lib/supabase/hydrate`가 맡는다.
- 테스트 스크립트는 없다. 변경 후 `pnpm exec tsc --noEmit`와 `pnpm lint`로 확인한다.

## Implementation Patterns

- 턴 상한은 `MAX_TOOL_STEPS`(8)다. 상한을 넘기면 `error` / `UPSTREAM_ERROR`를 보내고 종료한다.
- SSE 이벤트는 네 개다. `delta`는 `{ text }`, `tool`은 도구 카드 payload, `error`는 `ChatErrorBody`, `done`은 `{}`.
- 도구가 있으면 system instruction으로 MCP 도구 사용을 제한한다. 도구 선언 이름은 `s{index}_{sanitizedTool}`이고 충돌 시 고유 접미사를 붙인다.
- 모델에 돌려주는 도구 결과는 `functionResponsePayload`로 축약한다. 결과 문자열 상한은 `MAX_RESULT_CHARS`(12000)다.
- 빈 모델 응답은 성공으로 치지 않는다. 텍스트가 한 번도 없으면 `UPSTREAM_ERROR`다.
- 에러 코드는 `lib/chat/errors`의 `ERRORS`에만 추가한다. 상태 매핑은 `mapStatusToChatError`가 담당한다. 401, 403, 429, 5xx 이외는 `BAD_REQUEST`다.
- 클라이언트 전송은 `authHeaders`로 Bearer를 붙이고 `AbortController`로 취소한다. 새 전송은 이전 스트림을 abort한다.
- 스토어는 모듈 변수와 `subscribe` / `getSnapshot` / `getServerSnapshot`이다. 서버 스냅샷은 `ready: false`다.

## Local Golden Rules

### Do

- 도구 카드에 보이는 이름은 Gemini 별칭이 아니라 MCP `toolName`과 `serverName`이다.
- 채팅 요청 본문은 `parseChatRequest`로만 검증한다.

### Don't

- 도구 루프 안에서 사용자 메시지 원문을 다시 저장하거나 Supabase를 직접 호출하지 않는다.
- SSE 파서를 컴포넌트에 복제하지 않는다. `lib/chat/sse`의 `readSse`를 쓴다.
