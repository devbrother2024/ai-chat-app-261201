"use client";

import { PanelLeftClose, Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import type { ChatRoomSummary } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

type ChatSidebarProps = {
  rooms: ChatRoomSummary[];
  activeId: string;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onCollapse: () => void;
};

export function ChatSidebar({
  rooms,
  activeId,
  onCreate,
  onSelect,
  onDelete,
  onRename,
  onCollapse,
}: ChatSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const editingRef = useRef<string | null>(null);

  function beginEdit(room: ChatRoomSummary) {
    editingRef.current = room.id;
    setEditingId(room.id);
    setDraft(room.title);
  }

  function cancelEdit() {
    editingRef.current = null;
    setEditingId(null);
  }

  function commitEdit(value: string) {
    const id = editingRef.current;
    if (!id) return;
    editingRef.current = null;
    setEditingId(null);
    onRename(id, value);
  }

  function handleEditKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      commitEdit(event.currentTarget.value);
    }
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    commitEdit(draft);
  }

  return (
    <div className="app-chrome flex h-full min-h-0 flex-col bg-muted/30">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <h2 className="text-sm font-medium">대화</h2>
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="sm" onClick={onCreate}>
            <Plus />
            새 대화
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="대화 목록 접기"
            onClick={onCollapse}
          >
            <PanelLeftClose />
          </Button>
        </div>
      </div>

      <nav aria-label="대화 목록" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <ul className="flex flex-col gap-1">
          {rooms.map((room) => {
            const active = room.id === activeId;
            const editing = editingId === room.id;

            return (
              <li key={room.id} className="flex items-stretch gap-0.5">
                {editing ? (
                  <form className="min-w-0 flex-1" onSubmit={handleEditSubmit}>
                    <input
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={handleEditKeyDown}
                      onBlur={(event) => commitEdit(event.currentTarget.value)}
                      aria-label="채팅방 이름"
                      autoFocus
                      className="h-full w-full rounded-lg border border-ring bg-background px-2.5 py-2 text-sm outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect(room.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left",
                      active ? "bg-background text-foreground shadow-sm" : "hover:bg-background/70",
                    )}
                  >
                    <span className="block truncate text-sm">{room.title}</span>
                    <time className="mt-0.5 block text-xs text-muted-foreground" dateTime={room.updatedAt}>
                      {formatUpdated(room.updatedAt)}
                    </time>
                  </button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 self-center text-muted-foreground"
                  aria-label={`${room.title} 이름 변경`}
                  onClick={() => beginEdit(room)}
                >
                  <Pencil />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 self-center text-muted-foreground"
                  aria-label={`${room.title} 삭제`}
                  onClick={() => onDelete(room.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function formatUpdated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
