# AGENTS.md

## Operational Commands

패키지 매니저는 pnpm이다. npm, yarn, bun을 사용하지 않는다.

- 설치: `pnpm install`
- 개발 서버: `pnpm dev`
- 프로덕션 빌드: `pnpm build`
- 프로덕션 실행: `pnpm start`
- 린트: `pnpm lint`
- 타입 체크: `pnpm exec tsc --noEmit`
- UI 추가: `pnpm dlx shadcn@latest add <name>`

`package.json`에 `typecheck`, `format`, `test` 스크립트는 없다. 없는 스크립트를 실행하거나 문서에 추가하지 않는다.

## Golden Rules

### Immutable

- LLM(Gemini)과 MCP 호출은 서버에서만 한다. 클라이언트에서 Gemini, MCP SDK, 기타 모델 API를 직접 호출하지 않는다.
- 비밀 값은 `.env.local`에만 둔다. 키는 `GEMINI_API_KEY`, `GEMINI_MODEL`(없으면 `LLM_MODEL`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. 소스와 git에 넣지 않는다.
- 채팅과 MCP 서버 설정은 Supabase Postgres에 저장한다. 이메일 확인이 끝난 계정과 RLS로 소유자를 가른다. 클라이언트는 publishable 키만 쓴다.
- UI 프리미티브는 shadcn `base-nova`와 `@base-ui/react`다. Radix 기반 컴포넌트를 가져오지 않는다.
- 패키지 매니저는 pnpm이다.

### Do

- 요구된 MVP 범위만 구현한다.
- 스타일은 Tailwind CSS v4와 `app/globals.css`의 CSS 변수만 사용한다. `tailwind.config`는 없다.
- 앱 코드의 클래스 조합은 `@/lib/utils`의 `cn`을 사용한다.
- 아이콘은 `lucide-react`만 사용한다.
- 다크 모드는 `.dark` 클래스다.
- 폰트 변수는 sans가 `--font-sans`(Geist), mono가 `--font-geist-mono`다.
- 채팅 스트리밍은 Route Handler SSE `/api/chat/stream`으로 제공한다. 취소는 `AbortController`를 사용한다.
- 401, 403, 429, 5xx는 `code`, `message`, `retryable`로 매핑한다.
- 채팅방·메시지·MCP 서버 설정은 이메일 확인이 끝난 계정으로 Supabase에 저장한다. 테마는 `localStorage`다.
- 익명 로그인을 쓰지 않는다. 채팅·MCP Route Handler는 Bearer 세션이 있어야 한다.
- 로컬 state와 작은 훅으로 충분하면 전역 스토어를 추가하지 않는다. 채팅·인스펙터·세션은 모듈 스토어와 `useSyncExternalStore`를 쓴다.
- 파일은 500줄 이하로 유지한다.
- Next.js API를 쓰기 전에 이 파일 하단의 Next.js 에이전트 규칙을 따른다. `cacheComponents`와 `partialPrefetching`을 끄지 않는다.

### Don't

- 모델 API 키를 클라이언트 번들이나 `NEXT_PUBLIC_` 변수로 노출하지 않는다.
- shadcn 컴포넌트를 과거 문서에서 손으로 복사하지 않는다. CLI로 추가한다.
- Prisma, Drizzle 같은 ORM과 service role 키를 도입하지 않는다.
- 요청 범위를 넘는 인증, 인프라, 전역 상태 라이브러리를 추가하지 않는다.

## Project Context

MCP Host이자 Client인 AI 채팅 앱이다. 사용자는 Gemini와 대화하고, 연결한 MCP 도구 결과를 타임라인에서 본다.

Tech stack: Next.js 16.4.6 (App Router, Turbopack), React 19.3, TypeScript, Tailwind CSS 4.3, shadcn/ui base-nova (`@base-ui/react`), lucide-react, `@google/genai`, `@modelcontextprotocol/client`, Supabase (Postgres + email auth), pnpm 10.32.1.

UI 골격: 채팅(`/`)과 인스펙터(`/inspector`). 본문은 유저/AI 버블과 MCP 결과 카드, 하단은 입력창이다. 첫 스트리밍 청크, 로딩, 재시도 가능한 오류 표시를 우선한다.

## Standards & References

- TypeScript `strict`. import alias는 `@/*`.
- 서버 로직은 App Router Route Handler에 둔다. 동적 `params`는 Promise다.
- 설치와 배포 안내는 `README.md`를 본다. 이 파일에 복제하지 않는다.
- 커밋은 사용자가 요청할 때만 한다. 메시지는 한두 문장으로 변경 이유를 쓴다.
- 배포 대상은 Vercel이다. SSE Route Handler가 해당 런타임에서 동작하는지 확인하고 배포한다. stdio MCP는 장기 실행 Node 프로세스가 필요하다.
- Maintenance: 코드와 이 규칙이 어긋나면 `AGENTS.md` 수정을 제안한다. 구현이 규칙을 조용히 바꾸게 두지 않는다.

## Context Map

- **[Route Handler](./app/api/AGENTS.md)** — 채팅 SSE와 MCP 세션 Route Handler를 추가하거나 수정할 때.
- **[MCP 세션](./lib/mcp/AGENTS.md)** — 트랜스포트 연결, 프로세스 메모리 세션, MCP 에러 매핑을 바꿀 때.
- **[채팅 턴](./lib/chat/AGENTS.md)** — Gemini 스트리밍, 도구 루프, SSE 이벤트, 채팅 스토어를 바꿀 때.
- **[Supabase](./lib/supabase/AGENTS.md)** — 인증, RLS 클라이언트, 영속화, 생성 타입을 바꿀 때.
- **[인스펙터](./lib/inspector/AGENTS.md)** — MCP 서버 설정과 인스펙터 API 클라이언트를 바꿀 때.
- **[UI](./components/AGENTS.md)** — 화면, 인증 게이트, shadcn 프리미티브를 바꿀 때.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
