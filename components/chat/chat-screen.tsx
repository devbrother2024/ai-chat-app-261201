"use client";

import { Cable, LoaderCircle, PanelLeft, RotateCcw, Send, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { UserMenu } from "@/components/auth/user-menu";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { MarkdownMessage } from "@/components/chat/markdown-message";
import { RainbowToggle } from "@/components/chat/rainbow-toggle";
import { ToolCallCard } from "@/components/chat/tool-call-card";
import { useChat } from "@/components/chat/use-chat";
import { useMcpSessions } from "@/components/chat/use-mcp-sessions";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ChatScreenProps = {
  model: string;
};

export function ChatScreen({ model }: ChatScreenProps) {
  const {
    ready,
    activeId,
    rooms,
    messages,
    status,
    error,
    send,
    retry,
    stop,
    startRoom,
    openRoom,
    removeRoom,
    rename,
  } = useChat();
  const mcp = useMcpSessions();
  const [draft, setDraft] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = status !== "idle";
  const slashHint = draft.trimStart().startsWith("/");
  const title = rooms.find((room) => room.id === activeId)?.title ?? "새 대화";
  const last = messages.at(-1);
  const thinking =
    busy &&
    (status === "waiting" ||
      (last?.role === "assistant" &&
        !last.content &&
        (last.toolCalls?.every((call) => call.status !== "running") ?? true)));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status, error, activeId]);

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    void send(text);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    handleSubmit();
  }

  function handleCreate() {
    setDraft("");
    setNavOpen(false);
    startRoom();
  }

  function handleSelect(id: string) {
    setDraft("");
    setNavOpen(false);
    openRoom(id);
  }

  function handleDelete(id: string) {
    if (id === activeId) setDraft("");
    removeRoom(id);
  }

  return (
    <div className="app-shell flex h-dvh min-h-0 bg-background">
      <aside
        className={cn(
          "hidden w-64 shrink-0 border-r md:flex md:flex-col",
          sidebarCollapsed && "md:hidden",
        )}
      >
        <ChatSidebar
          rooms={rooms}
          activeId={activeId}
          onCreate={handleCreate}
          onSelect={handleSelect}
          onDelete={handleDelete}
          onRename={rename}
          onCollapse={() => setSidebarCollapsed(true)}
        />
      </aside>

      {navOpen ? (
        <div className="fixed inset-0 z-20 md:hidden">
          <button
            type="button"
            aria-label="대화 목록 닫기"
            className="absolute inset-0 bg-foreground/20"
            onClick={() => setNavOpen(false)}
          />
          <aside className="relative h-full w-72 max-w-[80%] border-r">
            <ChatSidebar
              rooms={rooms}
              activeId={activeId}
              onCreate={handleCreate}
              onSelect={handleSelect}
              onDelete={handleDelete}
              onRename={rename}
              onCollapse={() => setNavOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
      <header className="app-chrome flex shrink-0 items-center gap-2 border-b bg-background px-3 py-3 md:px-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="대화 목록 열기"
          onClick={() => setNavOpen(true)}
        >
          <PanelLeft />
        </Button>
        {sidebarCollapsed ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label="대화 목록 펼치기"
            onClick={() => setSidebarCollapsed(false)}
          >
            <PanelLeft />
          </Button>
        ) : null}
        <div className="min-w-0">
          <h1 className="truncate text-sm font-medium">{title}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {model}
            {mcp.toolCount > 0 ? ` · MCP 도구 ${mcp.toolCount}` : ""}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/inspector" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <Cable />
            인스펙터
          </Link>
          <RainbowToggle />
          <ThemeToggle />
          <UserMenu />
        </div>
      </header>

      <p className="app-chrome shrink-0 border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
        대화는 로그인한 계정으로 Supabase에 저장됩니다. API 키나 비밀번호 같은 민감 정보는 입력하지 마세요.
      </p>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
          {!ready ? (
            <div className="px-2 py-16 text-center text-sm text-muted-foreground">대화를 불러오는 중</div>
          ) : messages.length === 0 && status === "idle" ? (
            <div className="chat-empty px-2 py-16 text-center">
              <p className="text-sm font-medium">대화를 시작해 보세요</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {mcp.toolCount > 0
                  ? "연결된 MCP 도구를 사용해 답합니다. 메시지는 스트리밍으로 표시됩니다."
                  : "인스펙터에서 MCP 서버를 연결하면 채팅에서 도구를 쓸 수 있습니다."}
              </p>
            </div>
          ) : null}

          {messages.map((message) =>
            message.role === "user" ? (
              <article
                key={message.id}
                className="ml-auto max-w-[75%] rounded-2xl bg-primary px-3.5 py-2.5 text-sm leading-6 whitespace-pre-wrap text-primary-foreground"
              >
                {message.content}
              </article>
            ) : (
              <div key={message.id} className="mr-auto flex w-full max-w-2xl flex-col gap-2">
                {message.toolCalls?.map((call) => (
                  <ToolCallCard key={call.id} call={call} />
                ))}
                {message.content ? (
                  <article className="w-fit max-w-full rounded-2xl bg-muted px-4 py-3 text-foreground">
                    <MarkdownMessage content={message.content} />
                  </article>
                ) : null}
              </div>
            ),
          )}

          {thinking ? (
            <div className="mr-auto flex items-center gap-2 rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
              <LoaderCircle className="animate-spin" />
              응답을 생성하는 중
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="app-chrome shrink-0 border-t bg-background">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-3">
          {error ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-destructive">{error.message}</p>
              {error.retryable ? (
                <Button type="button" variant="outline" size="sm" onClick={retry} disabled={busy}>
                  <RotateCcw />
                  다시 시도
                </Button>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="메시지를 입력하세요"
                disabled={!ready || busy}
                rows={1}
                className="max-h-40 min-h-11 resize-none"
              />
              {slashHint ? (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  / 입력은 프롬프트로만 전달됩니다.
                </p>
              ) : null}
            </div>
            {busy ? (
              <Button type="button" variant="outline" size="icon-lg" onClick={stop} aria-label="응답 중지">
                <Square />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon-lg"
                disabled={!ready || draft.trim().length === 0}
                aria-label="메시지 보내기"
              >
                <Send />
              </Button>
            )}
          </form>
        </div>
      </footer>
      </div>
    </div>
  );
}
