import type { ChatLibrary, ChatRoom } from "@/lib/chat/types";

function room(
  id: string,
  title: string,
  updatedAt: string,
  messages: ChatRoom["messages"],
  titleEdited = false,
): ChatRoom {
  return {
    id,
    title,
    createdAt: messages[0]?.createdAt ?? updatedAt,
    updatedAt,
    titleEdited,
    messages,
  };
}

export const MOCK_CHAT_ROOMS: ChatRoom[] = [
  room("mock-room-deploy", "배포 전 체크리스트", "2026-12-01T06:25:12.000Z", [
    {
      id: "mock-msg-deploy-user",
      role: "user",
      content: "오늘 저녁 배포 전에 확인할 항목만 짧게 정리해줘.",
      createdAt: "2026-12-01T06:24:40.000Z",
    },
    {
      id: "mock-msg-deploy-ai",
      role: "assistant",
      content:
        "배포 전에 이것만 보면 됩니다.\n\n1. `main` 기준 마이그레이션이 스테이징에 이미 들어가 있는지\n2. SSE `/api/chat/stream`이 프로덕션에서 끊기지 않는지\n3. `GEMINI_API_KEY`와 Supabase publishable 키가 환경에 있는지\n4. 익명 로그인과 RLS가 켜져 있는지\n5. 롤백 커밋 해시와 담당자",
      createdAt: "2026-12-01T06:25:12.000Z",
    },
  ]),
  room("mock-room-slow-query", "슬로우 쿼리 원인", "2026-12-01T06:20:44.000Z", [
    {
      id: "mock-msg-sql-user",
      role: "user",
      content: "orders 테이블에서 최근 슬로우 쿼리 원인만 찾아줘.",
      createdAt: "2026-12-01T06:20:08.000Z",
    },
    {
      id: "mock-msg-sql-ai",
      role: "assistant",
      content:
        "`orders.created_at` 조건이 인덱스 없이 seq scan 되고 있습니다. `(status, created_at desc)` 인덱스를 추가하는 쪽이 비용 대비 효과가 큽니다.",
      createdAt: "2026-12-01T06:20:44.000Z",
      toolCalls: [
        {
          id: "mock-call-pg-stat",
          name: "query",
          serverName: "postgres",
          arguments: {
            sql: "select query, mean_exec_time from pg_stat_statements order by mean_exec_time desc limit 3",
          },
          status: "done",
          result: {
            content: [
              {
                type: "text",
                text: "select * from orders where created_at > now() - interval '7 days'  |  842.1 ms\nselect * from orders where status = 'paid'                     |  126.4 ms",
              },
            ],
          },
        },
      ],
    },
  ]),
  room("mock-room-readme", "README 초안", "2026-12-01T06:16:21.000Z", [
    {
      id: "mock-msg-readme-user",
      role: "user",
      content: "이 채팅 앱을 한 단락으로 소개하는 README 초안 써줘.",
      createdAt: "2026-12-01T06:15:48.000Z",
    },
    {
      id: "mock-msg-readme-ai",
      role: "assistant",
      content:
        "AI Chat은 Gemini와 MCP 도구를 한 화면에서 쓰는 브라우저 채팅 앱입니다. 대화와 서버 설정은 익명 Supabase 계정에 저장되고, 모델 호출과 MCP 세션은 서버 Route Handler에서만 이뤄집니다.",
      createdAt: "2026-12-01T06:16:21.000Z",
    },
  ]),
];

export function mockChatLibrary(): ChatLibrary {
  const now = new Date().toISOString();
  const blank: ChatRoom = {
    id: crypto.randomUUID(),
    title: "새 대화",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  return { activeId: MOCK_CHAT_ROOMS[0]?.id ?? blank.id, rooms: [...MOCK_CHAT_ROOMS, blank] };
}
