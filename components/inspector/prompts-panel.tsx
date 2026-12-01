"use client";

import { Play } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/components/inspector/catalog-list";
import { InspectorSplit } from "@/components/inspector/inspector-split";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { McpPrompt, PromptMessageView } from "@/lib/inspector/types";

type PromptsPanelProps = {
  prompts: McpPrompt[];
  onGet: (name: string, args: Record<string, string>) => Promise<PromptMessageView[]>;
};

export function PromptsPanel({ prompts, onGet }: PromptsPanelProps) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(prompts[0]?.name ?? null);
  const selected = prompts.find((prompt) => prompt.name === selectedId) ?? null;

  return (
    <InspectorSplit
      list={
        <CatalogList
          items={prompts.map((prompt) => ({
            id: prompt.name,
            title: prompt.name,
            description: prompt.description,
          }))}
          selectedId={selectedId}
          query={query}
          onQuery={setQuery}
          onSelect={setSelectedId}
          empty="일치하는 프롬프트가 없습니다."
        />
      }
    >
      {selected ? (
        <PromptRunner key={selected.name} prompt={selected} onGet={onGet} />
      ) : (
        <p className="text-sm text-muted-foreground">프롬프트를 선택하세요.</p>
      )}
    </InspectorSplit>
  );
}

function PromptRunner({
  prompt,
  onGet,
}: {
  prompt: McpPrompt;
  onGet: (name: string, args: Record<string, string>) => Promise<PromptMessageView[]>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<PromptMessageView[] | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const args = prompt.arguments ?? [];

  async function run() {
    const nextErrors: Record<string, string> = {};
    for (const argument of args) {
      if (argument.required && !values[argument.name]?.trim()) nextErrors[argument.name] = "필수입니다.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setMessages(null);
      return;
    }
    const filled = Object.fromEntries(args.map((argument) => [argument.name, values[argument.name]?.trim() ?? ""]));
    const used = Object.fromEntries(Object.entries(filled).filter(([, value]) => value));
    setErrors({});
    setBusy(true);
    setRunError(null);
    try {
      setMessages(await onGet(prompt.name, used));
    } catch (error) {
      setMessages(null);
      setRunError(error instanceof Error ? error.message : "불러오기에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-mono text-sm font-medium">{prompt.name}</h3>
          <Badge variant="secondary">prompt</Badge>
        </div>
        {prompt.description ? <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p> : null}
      </div>

      {args.length === 0 ? (
        <p className="text-sm text-muted-foreground">인자가 없습니다.</p>
      ) : (
        args.map((argument) => {
          const id = `prompt-${prompt.name}-${argument.name}`;
          return (
            <div key={argument.name} className="flex flex-col gap-1.5">
              <Label htmlFor={id} className="text-xs text-muted-foreground">
                <span className="font-mono text-foreground">{argument.name}</span>
                {argument.required ? <span className="text-destructive">*</span> : null}
              </Label>
              <Textarea
                id={id}
                value={values[argument.name] ?? ""}
                aria-invalid={Boolean(errors[argument.name])}
                className="min-h-16 field-sizing-fixed"
                onChange={(event) => setValues((current) => ({ ...current, [argument.name]: event.target.value }))}
              />
              {argument.description ? <p className="text-xs text-muted-foreground">{argument.description}</p> : null}
              {errors[argument.name] ? <p className="text-xs text-destructive">{errors[argument.name]}</p> : null}
            </div>
          );
        })
      )}

      <div>
        <Button type="button" disabled={busy} onClick={() => void run()}>
          <Play />
          {busy ? "불러오는 중" : "불러오기"}
        </Button>
      </div>
      {runError ? <p className="text-sm text-destructive">{runError}</p> : null}

      {messages ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium">메시지</h3>
          {messages.length === 0 ? <p className="text-sm text-muted-foreground">메시지가 없습니다.</p> : null}
          {messages.map((message, index) => (
            <article key={`${message.role}-${index}`} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{message.role}</p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{message.content}</p>
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}
