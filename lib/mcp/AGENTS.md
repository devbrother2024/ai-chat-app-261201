# MCP 세션

서버 프로세스 안의 MCP 클라이언트다. 설정 검증은 `lib/inspector`, 채팅 도구 바인딩은 `lib/chat/mcp-tools`가 이 모듈의 세션을 읽는다.

## Tech Stack & Constraints

- SDK는 `@modelcontextprotocol/client`만 사용한다. stdio는 `@modelcontextprotocol/client/stdio`다.
- 라이브 세션은 `globalThis.__mcpSessions`에만 있다. 다른 인스턴스, 콜드 스타트, 서버리스 재배치와 공유되지 않는다.
- stdio는 자식 프로세스를 띄운다. Vercel처럼 수명이 짧은 런타임에서는 HTTP 트랜스포트를 전제로 한다.
- 테스트 스크립트는 없다. 변경 후 `pnpm exec tsc --noEmit`와 `pnpm lint`로 확인한다.

## Implementation Patterns

- 클라이언트 정보는 `{ name: "ai-chat-app", version: "0.1.0" }`로 고정한다.
- `stdio`는 `connectStdio`다. env는 `getDefaultEnvironment()` 위에 사용자 env를 덮어쓴다. stderr는 pipe로 모아 연결 실패 메시지에 포함한다.
- `http`는 Streamable HTTP를 먼저 시도한다. 상태 400, 404, 405일 때만 `SSEClientTransport`로 한 번 폴백한다. 그 외 상태는 폴백하지 않는다.
- 세션 id는 `crypto.randomUUID()`다. 카탈로그 조회가 실패하면 `closeSession`으로 방금 연 세션을 닫고 에러를 다시 던진다.
- 종료는 `closing` 플래그를 세운 뒤 Map에서 제거하고 `disconnectClient`를 호출한다. Streamable HTTP는 `terminateSession` 후 `client.close()`다.
- 전송이 스스로 닫히면 `onclose`에서 Map 항목을 지운다. `closing` 중이면 삭제하지 않는다.
- 도메인 실패는 `fail`로 `McpRequestError`를 던진다. HTTP 상태 매핑은 `lib/mcp/errors`의 `mapMcpError`만 수정한다.
- 요청 본문 파싱은 `lib/mcp/parse`에 둔다. Route Handler에 파서를 복제하지 않는다.

## Local Golden Rules

### Do

- 없는 세션은 `NOT_FOUND`다. `sessionClient`는 없으면 throw하고, `getSessionClient`는 `null`을 반환한다.
- 연결 실패 시 클라이언트를 `close`한 뒤 에러를 전파한다.

### Don't

- 세션 Map을 모듈 바깥으로 내보내거나 Redis 등 외부 세션 저장소를 이 변경 없이 도입하지 않는다.
- 브라우저 번들에서 이 모듈을 import하지 않는다. `connect.ts`는 Node stdio에 의존한다.
