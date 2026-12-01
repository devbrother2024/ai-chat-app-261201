import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { KeyValueRow } from "@/lib/inspector/types";

type KeyValueFieldsProps = {
  label: string;
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  disabled?: boolean;
  keyPlaceholder: string;
  valuePlaceholder: string;
};

export function KeyValueFields({
  label,
  rows,
  onChange,
  disabled = false,
  keyPlaceholder,
  valuePlaceholder,
}: KeyValueFieldsProps) {
  function update(id: string, patch: Partial<KeyValueRow>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => onChange([...rows, { id: crypto.randomUUID(), key: "", value: "" }])}
        >
          <Plus />
          추가
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">없음</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-2">
              <Input
                value={row.key}
                disabled={disabled}
                placeholder={keyPlaceholder}
                aria-label={`${label} 키`}
                spellCheck={false}
                onChange={(event) => update(row.id, { key: event.target.value })}
              />
              <Input
                value={row.value}
                disabled={disabled}
                placeholder={valuePlaceholder}
                aria-label={`${label} 값`}
                spellCheck={false}
                onChange={(event) => update(row.id, { value: event.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                aria-label={`${label} 항목 삭제`}
                onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
