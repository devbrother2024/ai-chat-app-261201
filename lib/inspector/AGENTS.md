# 인스펙터

MCP 서버 설정과 카탈로그 화면의 데이터 계층이다. 프로세스 안 연결은 `lib/mcp`, 브라우저 호출은 이 모듈의 `api.ts`만 통과한다.

## Tech Stack & Constraints

- 트랜스포트는 `stdio`와 `http`뿐이다. 설정 필드는 `lib/inspector/types`의 `InspectorServer`를 따른다.
- 라이브 세션은 서버 메모리에 있고, 여기 저장되는 `session`은 재접속에 쓰는 스냅샷이다.
- 테스트 스크립트는 없다. 변경 후 `pnpm exec tsc --noEmit`와 `pnpm lint`로 확인한다.

## Implementation Patterns

- 브라우저의 MCP 작업은 `lib/inspector/api`의 `fetch` 함수를 추가한다. 경로는 `/api/mcp/sessions`와 하위 경로이고 헤더는 `authHeaders`다.
- 세션 조회가 404면 `null`이다. 그 외 실패는 JSON 에러 본문을 throw한다.
- 서버 검증은 `validateServer`와 `rowsToRecord`다. env·header의 빈 키와 중복 키는 연결 전에 거절한다.
- stdio 인자는 `argsText`의 줄 단위다. `argumentLines` 이외의 셸 파싱을 넣지 않는다.
- 미리보기 서버는 `initialServers`다. 새 초깃값을 넣을 때 토큰, 비밀번호, 실제 시크릿을 채우지 않는다.
- 디스크 직렬화는 `lib/inspector/storage`의 parse/serialize만 수정한다. 화면 스토어는 `lib/inspector/store`다.

## Local Golden Rules

### Do

- 도구 호출, 리소스 읽기, 프롬프트 실행은 세션 id와 함께 해당 API 함수로만 보낸다.
- 연결 전에는 `validateServer` 실패 문구를 사용자에게 그대로 보여 준다.

### Don't

- 인스펙터 코드에서 `@modelcontextprotocol/client`나 `@google/genai`를 import하지 않는다.
- 서버 URL이나 헤더를 로그로 남기지 않는다.
