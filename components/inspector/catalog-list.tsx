import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type CatalogEntry = {
  id: string;
  title: string;
  description?: string;
  meta?: string;
};

type CatalogListProps = {
  items: CatalogEntry[];
  selectedId: string | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  empty: string;
};

export function CatalogList({ items, selectedId, query, onQuery, onSelect, empty }: CatalogListProps) {
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? items.filter((item) =>
        [item.title, item.description, item.meta].some((value) => value?.toLowerCase().includes(needle)),
      )
    : items;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            placeholder="검색"
            aria-label="목록 검색"
            className="pl-8"
            onChange={(event) => onQuery(event.target.value)}
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {visible.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">{empty}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {visible.map((item) => {
              const selected = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-2 text-left",
                      selected ? "bg-background shadow-sm" : "hover:bg-background/70",
                    )}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="block truncate font-mono text-sm">{item.title}</span>
                    {item.description ? (
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.description}</span>
                    ) : null}
                    {item.meta ? (
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">{item.meta}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
