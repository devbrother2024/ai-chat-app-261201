import { Check, LoaderCircle, Wrench, X } from "lucide-react";

import { ResultView } from "@/components/inspector/result-view";
import { Badge } from "@/components/ui/badge";
import type { ChatToolCall } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

export function ToolCallCard({ call }: { call: ChatToolCall }) {
  const keys = Object.keys(call.arguments);

  return (
    <article className="w-full rounded-2xl border bg-card text-card-foreground">
      <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <Wrench className="size-3.5 text-muted-foreground" />
        <h3 className="font-mono text-xs font-medium">{call.name}</h3>
        {call.serverName ? <Badge variant="outline">{call.serverName}</Badge> : null}
        <StatusBadge status={call.status} />
      </header>

      <div className="flex flex-col gap-3 px-3 py-3">
        <section className="flex flex-col gap-1.5">
          <h4 className="text-[11px] font-medium text-muted-foreground">매개변수</h4>
          {keys.length === 0 ? (
            <p className="text-xs text-muted-foreground">없음</p>
          ) : (
            <dl className="grid gap-1.5">
              {keys.map((key) => (
                <div key={key} className="min-w-0">
                  <dt className="font-mono text-[11px] text-muted-foreground">{key}</dt>
                  <dd className="mt-0.5 overflow-x-auto rounded-md bg-muted/60 px-2 py-1 font-mono text-xs whitespace-pre-wrap">
                    {formatValue(call.arguments[key])}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {call.status === "error" && call.error ? (
          <p className="text-xs text-destructive">{call.error}</p>
        ) : null}
        {call.result !== undefined ? <ResultView value={call.result} /> : null}
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: ChatToolCall["status"] }) {
  return (
    <span
      className={cn(
        "ml-auto inline-flex items-center gap-1 text-[11px]",
        status === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {status === "running" ? <LoaderCircle className="size-3 animate-spin" /> : null}
      {status === "done" ? <Check className="size-3" /> : null}
      {status === "error" ? <X className="size-3" /> : null}
      {status === "running" ? "실행 중" : status === "done" ? "완료" : "실패"}
    </span>
  );
}

function formatValue(value: unknown) {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
