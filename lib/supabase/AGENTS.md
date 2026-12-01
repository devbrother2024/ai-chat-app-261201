# Supabase

이메일 확정 계정의 세션과 소유 데이터만 다룬다. 채팅·인스펙터 모듈 스토어는 `hydrate`를 통해 이 클라이언트와 동기화한다.

## Tech Stack & Constraints

- `@supabase/supabase-js`와 publishable 키만 사용한다. service role 키와 ORM은 없다.
- 테이블은 `chat_rooms`, `chat_messages`, `mcp_servers`, `user_ui_state`다. 소유 컬럼은 `user_id`다.
- `lib/supabase/database.ts`는 생성 타입이다. 스키마를 바꾸면 타입을 재생성하고 헬퍼를 손으로 고치지 않는다.
- 테스트 스크립트는 없다. 변경 후 `pnpm exec tsc --noEmit`와 `pnpm lint`로 확인한다.

## Implementation Patterns

- 브라우저 클라이언트는 `getSupabase` 싱글톤이다. `persistSession`, `autoRefreshToken`, `detectSessionInUrl`, `flowType: "pkce"`.
- Route Handler 검증은 `getRequestUser`다. 요청마다 `persistSession: false`인 클라이언트를 만들고 `auth.getUser(token)`만 호출한다. 익명이거나 `email_confirmed_at`이 없으면 사용자로 인정하지 않는다.
- 클라이언트의 보호 API 호출은 `authHeaders`로 `Authorization: Bearer`를 붙인다.
- 읽기·쓰기는 `lib/supabase/remote`의 `loadAppData`와 `saveAppData`로 모은다. 방 메시지 교체는 방 단위 replace다.
- 로그인·로그아웃에 맞춘 메모리 반영은 `lib/supabase/hydrate`의 `handleAuthEvent`다. 화면이 Supabase를 직접 구독해 스토어를 고치지 않는다.
- 인증 화면 에러 문구는 `lib/supabase/auth-error`에서 매핑한다.

## Local Golden Rules

### Do

- 쿼리에 `user_id` 조건을 넣고, RLS가 같은 경계를 강제한다고 가정한다.
- 세션이 바뀌면 채팅·인스펙터 스토어를 hydrate 경로로만 초기화한다.

### Don't

- 서버에서 사용자 JWT로 Postgres를 쓰지 않는다. 서버 Supabase 호출은 `getUser` 검증뿐이다.
- 익명 로그인, 매직 링크 외 추가 인증 제공자를 요청 없이 넣지 않는다.
