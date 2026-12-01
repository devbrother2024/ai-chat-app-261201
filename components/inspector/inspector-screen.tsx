"use client";

import { ArrowLeft, Download, PanelLeft, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { CapabilityWorkspace } from "@/components/inspector/capability-workspace";
import { ConfigDialog } from "@/components/inspector/config-dialog";
import { ConnectionPanel } from "@/components/inspector/connection-panel";
import { ServerSidebar } from "@/components/inspector/server-sidebar";
import { useInspector } from "@/components/inspector/use-inspector";
import { UserMenu } from "@/components/auth/user-menu";
import { RainbowToggle } from "@/components/chat/rainbow-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { callMcpTool, getMcpPrompt, readMcpResource } from "@/lib/inspector/api";
import { cn } from "@/lib/utils";

export function InspectorScreen() {
  const {
    servers,
    activeId,
    sessions,
    busyIds,
    issues,
    storageError,
    ready,
    selectServer,
    addServer,
    updateServer,
    removeServer,
    connect,
    disconnect,
    importServers,
  } = useInspector();
  const [settingsOpen, setSettingsOpen] = useState<Record<string, boolean>>({});
  const [configMode, setConfigMode] = useState<"import" | "export" | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const active = servers.find((server) => server.id === activeId) ?? null;
  const activeSession = active ? sessions[active.id] : undefined;

  function handleSelect(id: string) {
    selectServer(id);
    setNavOpen(false);
  }

  function handleAdd() {
    addServer();
    setNavOpen(false);
  }

  async function handleImport(next: typeof servers) {
    await importServers(next);
    setConfigMode(null);
    setNavOpen(false);
  }

  return (
    <div className="app-shell flex h-dvh min-h-0 bg-background">
      <aside className={cn("hidden w-72 shrink-0 border-r md:flex md:flex-col", sidebarCollapsed && "md:hidden")}>
        <ServerSidebar
          servers={servers}
          activeId={activeId}
          onSelect={handleSelect}
          onAdd={handleAdd}
          onCollapse={() => setSidebarCollapsed(true)}
        />
      </aside>

      {navOpen ? (
        <div className="fixed inset-0 z-20 md:hidden">
          <button
            type="button"
            aria-label="서버 목록 닫기"
            className="absolute inset-0 bg-foreground/20"
            onClick={() => setNavOpen(false)}
          />
          <aside className="relative h-full w-72 max-w-[80%] border-r">
            <ServerSidebar
              servers={servers}
              activeId={activeId}
              onSelect={handleSelect}
              onAdd={handleAdd}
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
            aria-label="서버 목록 열기"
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
              aria-label="서버 목록 펼치기"
              onClick={() => setSidebarCollapsed(false)}
            >
              <PanelLeft />
            </Button>
          ) : null}
          <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft />
            채팅
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-medium">MCP Inspector</h1>
            <p className="truncate text-xs text-muted-foreground">서버 연결과 기능 검사</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button type="button" variant="outline" size="sm" aria-label="설정 가져오기" onClick={() => setConfigMode("import")}>
              <Upload />
              <span className="hidden sm:inline">가져오기</span>
            </Button>
            <Button type="button" variant="outline" size="sm" aria-label="설정 내보내기" onClick={() => setConfigMode("export")}>
              <Download />
              <span className="hidden sm:inline">내보내기</span>
            </Button>
            <RainbowToggle />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <p className="app-chrome shrink-0 border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
          서버 설정과 연결 정보는 로그인한 계정으로 Supabase에 저장됩니다. 환경 변수, 헤더, 토큰 같은 비밀 값도 남으니
          공유 기기에서는 주의하세요.
        </p>
        {storageError ? <p className="shrink-0 border-b px-4 py-2 text-xs text-destructive">{storageError}</p> : null}

        {!ready ? (
          <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-muted-foreground">
            설정을 불러오는 중
          </div>
        ) : active ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <ConnectionPanel
              server={active}
              error={issues[active.id]}
              open={settingsOpen[active.id] ?? active.status !== "connected"}
              busy={Boolean(busyIds[active.id])}
              identity={activeSession?.serverVersion}
              instructions={activeSession?.instructions}
              onOpenChange={(open) => setSettingsOpen((current) => ({ ...current, [active.id]: open }))}
              onChange={(patch) => updateServer(active.id, patch)}
              onConnect={() => void connect(active.id)}
              onDisconnect={() => void disconnect(active.id)}
              onRemove={() => void removeServer(active.id)}
            />
            {active.status === "connected" && activeSession ? (
              <CapabilityWorkspace
                key={activeSession.sessionId}
                catalog={activeSession}
                onCallTool={(name, args) => callMcpTool(activeSession.sessionId, name, args)}
                onReadResource={(uri) => readMcpResource(activeSession.sessionId, uri)}
                onGetPrompt={(name, args) => getMcpPrompt(activeSession.sessionId, name, args)}
              />
            ) : (
              <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-muted-foreground">
                연결하면 이 서버의 Tools, Resources, Prompts를 검사할 수 있습니다.
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-sm text-muted-foreground">서버를 추가하거나 JSON 설정을 가져오세요.</p>
            <div className="flex gap-2">
              <Button type="button" onClick={handleAdd}>
                서버 추가
              </Button>
              <Button type="button" variant="outline" onClick={() => setConfigMode("import")}>
                가져오기
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfigDialog
        mode={configMode}
        servers={servers}
        onClose={() => setConfigMode(null)}
        onImport={(next) => void handleImport(next)}
      />
    </div>
  );
}
