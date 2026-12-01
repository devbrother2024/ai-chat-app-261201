import type { ReactNode } from "react";

export function InspectorSplit({ list, children }: { list: ReactNode; children: ReactNode }) {
  return (
    <div className="grid h-full min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,16rem)_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-1">
      <div className="app-chrome min-h-0 border-b bg-muted/30 lg:border-r lg:border-b-0">{list}</div>
      <div className="min-h-0 overflow-y-auto p-4">{children}</div>
    </div>
  );
}
