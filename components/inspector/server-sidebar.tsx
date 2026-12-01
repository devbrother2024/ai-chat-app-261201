"use client";

import { PanelLeftClose, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { serverSummary, transportLabel } from "@/lib/inspector/servers";
import type { InspectorServer } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type ServerSidebarProps = {
  servers: InspectorServer[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onCollapse: () => void;
};

export function ServerSidebar({ servers, activeId, onSelect, onAdd, onCollapse }: ServerSidebarProps) {
  return (
    <div className="app-chrome flex h-full min-h-0 flex-col bg-muted/30">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <h2 className="text-sm font-medium">서버</h2>
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="sm" onClick={onAdd}>
            <Plus />
            추가
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="서버 목록 접기" onClick={onCollapse}>
            <PanelLeftClose />
          </Button>
        </div>
      </div>
      <nav aria-label="MCP 서버" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {servers.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">서버가 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {servers.map((server) => {
              const active = server.id === activeId;
              return (
                <li key={server.id}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-2 text-left",
                      active ? "bg-background text-foreground shadow-sm" : "hover:bg-background/70",
                    )}
                    onClick={() => onSelect(server.id)}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          server.status === "connected" ? "bg-foreground" : "bg-border",
                        )}
                      />
                      <span className="truncate text-sm">{server.name}</span>
                    </span>
                    <span className="mt-0.5 block truncate pl-3.5 text-xs text-muted-foreground">
                      {transportLabel(server.transport)} · {server.status === "connected" ? "연결됨" : "끊김"}
                    </span>
                    <span className="mt-0.5 block truncate pl-3.5 font-mono text-[11px] text-muted-foreground">
                      {serverSummary(server)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </div>
  );
}
