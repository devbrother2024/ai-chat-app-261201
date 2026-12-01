"use client";

import { Play } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/components/inspector/catalog-list";
import { InspectorSplit } from "@/components/inspector/inspector-split";
import { ResultView } from "@/components/inspector/result-view";
import { SchemaFields } from "@/components/inspector/schema-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { readArguments } from "@/lib/inspector/schema";
import type { McpTool } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type ToolsPanelProps = {
  tools: McpTool[];
  onRun: (name: string, args: Record<string, unknown>) => Promise<unknown>;
};

export function ToolsPanel({ tools, onRun }: ToolsPanelProps) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(tools[0]?.name ?? null);
  const selected = tools.find((tool) => tool.name === selectedId) ?? null;

  return (
    <InspectorSplit
      list={
        <CatalogList
          items={tools.map((tool) => ({
            id: tool.name,
            title: tool.name,
            description: tool.description,
          }))}
          selectedId={selectedId}
          query={query}
          onQuery={setQuery}
          onSelect={setSelectedId}
          empty="일치하는 도구가 없습니다."
        />
      }
    >
      {selected ? (
        <ToolRunner key={selected.name} tool={selected} onRun={onRun} />
      ) : (
        <p className="text-sm text-muted-foreground">도구를 선택하세요.</p>
      )}
    </InspectorSplit>
  );
}

function ToolRunner({
  tool,
  onRun,
}: {
  tool: McpTool;
  onRun: (name: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const [mode, setMode] = useState<"form" | "json">("form");
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [jsonText, setJsonText] = useState("{}");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [result, setResult] = useState<unknown>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    let args: Record<string, unknown>;
    if (mode === "json") {
      try {
        const parsed = JSON.parse(jsonText) as unknown;
        if (!isRecord(parsed)) {
          setJsonError("JSON 객체여야 합니다.");
          setResult(null);
          return;
        }
        setJsonError(null);
        args = parsed;
      } catch {
        setJsonError("JSON 형식이 아닙니다.");
        setResult(null);
        return;
      }
    } else {
      const parsed = readArguments(tool.inputSchema, values);
      if (!parsed.ok) {
        setErrors(parsed.errors);
        setResult(null);
        return;
      }
      setErrors({});
      args = parsed.value;
    }

    setBusy(true);
    setRunError(null);
    try {
      setResult(await onRun(tool.name, args));
    } catch (error) {
      setResult(null);
      setRunError(error instanceof Error ? error.message : "실행에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-mono text-sm font-medium">{tool.name}</h3>
          <Badge variant="secondary">tool</Badge>
        </div>
        {tool.description ? <p className="mt-1 text-sm text-muted-foreground">{tool.description}</p> : null}
      </div>

      <div className="flex w-fit rounded-lg bg-muted p-1">
        {(
          [
            ["form", "폼"],
            ["json", "JSON"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={cn(
              "h-7 rounded-md px-3 text-xs font-medium",
              mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
            )}
            onClick={() => setMode(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "form" ? (
        <SchemaFields
          schema={tool.inputSchema}
          values={values}
          errors={errors}
          onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <Textarea
            value={jsonText}
            spellCheck={false}
            aria-invalid={Boolean(jsonError)}
            aria-label="도구 인자 JSON"
            className="min-h-36 field-sizing-fixed font-mono text-xs"
            onChange={(event) => setJsonText(event.target.value)}
          />
          {jsonError ? <p className="text-xs text-destructive">{jsonError}</p> : null}
        </div>
      )}

      <div>
        <Button type="button" disabled={busy} onClick={() => void run()}>
          <Play />
          {busy ? "실행 중" : "실행"}
        </Button>
      </div>
      {runError ? <p className="text-sm text-destructive">{runError}</p> : null}
      {result ? <ResultView value={result} /> : null}
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
