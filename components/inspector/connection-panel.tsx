"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { KeyValueFields } from "@/components/inspector/key-value-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { serverSummary, transportLabel } from "@/lib/inspector/servers";
import type { InspectorServer, McpTransport, ServerIdentity } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type ConnectionPanelProps = {
  server: InspectorServer;
  error?: string;
  open: boolean;
  busy?: boolean;
  identity?: ServerIdentity;
  instructions?: string;
  onOpenChange: (open: boolean) => void;
  onChange: (patch: Partial<InspectorServer>) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onRemove: () => void;
};

export function ConnectionPanel({
  server,
  error,
  open,
  busy = false,
  identity,
  instructions,
  onOpenChange,
  onChange,
  onConnect,
  onDisconnect,
  onRemove,
}: ConnectionPanelProps) {
  const connected = server.status === "connected";
  const formId = `${server.id}-connection`;
  const identityLabel = [identity?.name, identity?.version].filter(Boolean).join(" ");

  return (
    <div className="app-chrome shrink-0 border-b">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-sm font-medium">{server.name}</h2>
            <Badge variant="outline">{transportLabel(server.transport)}</Badge>
            <Badge variant="secondary">{busy ? "처리 중" : connected ? "연결됨" : "끊김"}</Badge>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{serverSummary(server)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => onOpenChange(!open)}>
            <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
            설정
          </Button>
          {connected ? (
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onDisconnect}>
              연결 해제
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={busy} onClick={onConnect}>
              {busy ? "연결 중" : "연결"}
            </Button>
          )}
          <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={onRemove}>
            삭제
          </Button>
        </div>
      </div>

      {connected ? (
        <p className="border-t bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          {identityLabel ? `${identityLabel}. ` : ""}
          Tools, Resources, Prompts 실행은 이 MCP 서버로 요청됩니다.
          {instructions ? ` ${instructions}` : ""}
        </p>
      ) : null}

      {open ? (
        <form
          id={formId}
          className="flex max-h-80 flex-col gap-3 overflow-y-auto border-t px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!connected) onConnect();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="이름" htmlFor={`${formId}-name`}>
              <Input
                id={`${formId}-name`}
                value={server.name}
                disabled={connected}
                spellCheck={false}
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">전송 방식</Label>
              <div className="grid h-8 grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                {(
                  [
                    ["stdio", "STDIO"],
                    ["http", "Streamable HTTP"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={connected}
                    aria-pressed={server.transport === value}
                    className={cn(
                      "rounded-md text-xs font-medium disabled:opacity-50",
                      server.transport === value ? "bg-background shadow-sm" : "text-muted-foreground",
                    )}
                    onClick={() => onChange({ transport: value satisfies McpTransport })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {server.transport === "stdio" ? (
            <>
              <Field label="명령" htmlFor={`${formId}-command`}>
                <Input
                  id={`${formId}-command`}
                  value={server.command}
                  disabled={connected}
                  placeholder="npx"
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => onChange({ command: event.target.value })}
                />
              </Field>
              <Field label="인자" htmlFor={`${formId}-args`} hint="한 줄에 하나">
                <Textarea
                  id={`${formId}-args`}
                  value={server.argsText}
                  disabled={connected}
                  spellCheck={false}
                  className="min-h-20 field-sizing-fixed font-mono text-xs"
                  onChange={(event) => onChange({ argsText: event.target.value })}
                />
              </Field>
              <Field label="작업 디렉터리" htmlFor={`${formId}-cwd`}>
                <Input
                  id={`${formId}-cwd`}
                  value={server.cwd}
                  disabled={connected}
                  placeholder="선택"
                  spellCheck={false}
                  onChange={(event) => onChange({ cwd: event.target.value })}
                />
              </Field>
              <KeyValueFields
                label="환경 변수"
                rows={server.env}
                disabled={connected}
                keyPlaceholder="KEY"
                valuePlaceholder="value"
                onChange={(env) => onChange({ env })}
              />
            </>
          ) : (
            <>
              <Field label="URL" htmlFor={`${formId}-url`}>
                <Input
                  id={`${formId}-url`}
                  value={server.url}
                  disabled={connected}
                  placeholder="https://example.com/mcp"
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => onChange({ url: event.target.value })}
                />
              </Field>
              <KeyValueFields
                label="헤더"
                rows={server.headers}
                disabled={connected}
                keyPlaceholder="Authorization"
                valuePlaceholder="Bearer TOKEN"
                onChange={(headers) => onChange({ headers })}
              />
            </>
          )}

          <p className="text-xs text-muted-foreground">
            환경 변수와 헤더는 Supabase에 저장됩니다. 내보내기 JSON에도 포함됩니다.
          </p>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </form>
      ) : null}
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
