# UI

채팅, 인스펙터, 인증 화면이다. 데이터 변경은 `lib` 스토어와 Route Handler에 맡기고, 이 디렉터리는 구독과 입력만 한다.

## Tech Stack & Constraints

- 프리미티브는 `components/ui`의 shadcn `base-nova`다. 추가·갱신은 `pnpm dlx shadcn@latest add <name>`만 사용한다.
- CLI가 만든 `components/ui`는 `cn`을 `cn` 패키지에서 import한다. 그 파일을 앱 코드 스타일로 되돌리지 않는다.
- 앱 컴포넌트는 `cn`을 `@/lib/utils`에서 import한다.
- 화면은 `"use client"`다. `app` 페이지는 게이트와 스크린 조합만 한다.
- 테스트 스크립트는 없다. UI를 바꾸면 브라우저에서 해당 흐름을 확인하고, `pnpm exec tsc --noEmit`와 `pnpm lint`를 실행한다.

## Implementation Patterns

- 채팅 화면은 `useChat`, 인스펙터는 `useInspector`를 쓴다. 둘 다 `useSyncExternalStore`로 모듈 스토어를 구독한다.
- 로그인 필요 화면은 `AuthGate`, 로그인·가입 화면은 `GuestOnly`로 감싼다. 세션 확인 중에는 빈 화면 대신 짧은 상태 문구를 보여 준다.
- 보호 API 호출은 컴포넌트에서 `fetch`하지 않는다. 채팅은 `useChat`, MCP는 `lib/inspector/api`를 통한다.
- 마크다운은 `react-markdown`과 `remark-gfm`이다. 원문 HTML을 그대로 주입하지 않는다.
- 테마 토글은 `components/theme`다. 초기 깜빡임 방지는 `lib/theme`의 인라인 스크립트가 담당한다.

## Local Golden Rules

### Do

- 스트리밍 중 입력은 잠그고, 취소는 기존 `AbortController`를 호출한다.
- 오류는 `retryable`에 맞춰 다시 시도할 수 있게 보여 준다.

### Don't

- `components/ui`에 비즈니스 로직이나 데이터 fetch를 넣지 않는다.
- 새 전역 상태 라이브러리나 Radix 패키지를 추가하지 않는다.
