"use client";

import { Play } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/components/inspector/catalog-list";
import { InspectorSplit } from "@/components/inspector/inspector-split";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isImageMime, mediaSrc } from "@/lib/inspector/media";
import type { McpResource, McpResourceTemplate, ResourceContent } from "@/lib/inspector/types";

type ResourceItem =
  | { kind: "resource"; resource: McpResource }
  | { kind: "template"; template: McpResourceTemplate };

type ResourcesPanelProps = {
  resources: McpResource[];
  templates: McpResourceTemplate[];
  onRead: (uri: string) => Promise<ResourceContent[]>;
};

export function ResourcesPanel({ resources, templates, onRead }: ResourcesPanelProps) {
  const items: ResourceItem[] = [
    ...resources.map((resource) => ({ kind: "resource" as const, resource })),
    ...templates.map((template) => ({ kind: "template" as const, template })),
  ];
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(items[0] ? itemId(items[0]) : null);
  const selected = items.find((item) => itemId(item) === selectedId) ?? null;

  return (
    <InspectorSplit
      list={
        <CatalogList
          items={items.map((item) =>
            item.kind === "resource"
              ? {
                  id: itemId(item),
                  title: item.resource.name,
                  description: item.resource.description,
                  meta: item.resource.uri,
                }
              : {
                  id: itemId(item),
                  title: item.template.name,
                  description: item.template.description,
                  meta: item.template.uriTemplate,
                },
          )}
          selectedId={selectedId}
          query={query}
          onQuery={setQuery}
          onSelect={setSelectedId}
          empty="일치하는 리소스가 없습니다."
        />
      }
    >
      {selected?.kind === "resource" ? (
        <ResourceReader key={selected.resource.uri} resource={selected.resource} onRead={onRead} />
      ) : selected?.kind === "template" ? (
        <TemplateReader key={selected.template.uriTemplate} template={selected.template} onRead={onRead} />
      ) : (
        <p className="text-sm text-muted-foreground">리소스를 선택하세요.</p>
      )}
    </InspectorSplit>
  );
}

function ResourceReader({
  resource,
  onRead,
}: {
  resource: McpResource;
  onRead: (uri: string) => Promise<ResourceContent[]>;
}) {
  const [contents, setContents] = useState<ResourceContent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function read() {
    setBusy(true);
    setError(null);
    try {
      setContents(await onRead(resource.uri));
    } catch (caught) {
      setContents(null);
      setError(caught instanceof Error ? caught.message : "읽기에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <ResourceHeading
        title={resource.name}
        description={resource.description}
        mimeType={resource.mimeType}
        target={resource.uri}
        kind="resource"
      />
      <div>
        <Button type="button" disabled={busy} onClick={() => void read()}>
          <Play />
          {busy ? "읽는 중" : "읽기"}
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {contents ? <ContentPreview contents={contents} /> : null}
    </div>
  );
}

function TemplateReader({
  template,
  onRead,
}: {
  template: McpResourceTemplate;
  onRead: (uri: string) => Promise<ResourceContent[]>;
}) {
  const variables = templateVariables(template.uriTemplate);
  const names = [...new Set(variables.map((variable) => variable.name))];
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{ uri: string; contents: ResourceContent[] } | null>(null);
  const [busy, setBusy] = useState(false);

  async function read() {
    const missing = names.filter((name) => !values[name]?.trim());
    if (missing.length > 0) {
      setError(`${missing.join(", ")} 값을 입력하세요.`);
      setResolved(null);
      return;
    }
    const uri = variables.reduce(
      (current, variable) => current.replaceAll(variable.token, values[variable.name]?.trim() ?? ""),
      template.uriTemplate,
    );
    setBusy(true);
    setError(null);
    try {
      setResolved({ uri, contents: await onRead(uri) });
    } catch (caught) {
      setResolved(null);
      setError(caught instanceof Error ? caught.message : "읽기에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <ResourceHeading
        title={template.name}
        description={template.description}
        mimeType={template.mimeType}
        target={template.uriTemplate}
        kind="template"
      />
      {names.map((name) => (
        <div key={name} className="flex flex-col gap-1.5">
          <Label htmlFor={`tpl-${name}`} className="text-xs text-muted-foreground">
            <span className="font-mono text-foreground">{name}</span>
            <span className="text-destructive">*</span>
          </Label>
          <Input
            id={`tpl-${name}`}
            value={values[name] ?? ""}
            spellCheck={false}
            onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
          />
        </div>
      ))}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div>
        <Button type="button" disabled={busy} onClick={() => void read()}>
          <Play />
          {busy ? "읽는 중" : "읽기"}
        </Button>
      </div>
      {resolved ? (
        <>
          <p className="truncate font-mono text-xs text-muted-foreground">{resolved.uri}</p>
          <ContentPreview contents={resolved.contents} />
        </>
      ) : null}
    </div>
  );
}

function ResourceHeading({
  title,
  description,
  mimeType,
  target,
  kind,
}: {
  title: string;
  description?: string;
  mimeType?: string;
  target: string;
  kind: "resource" | "template";
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        <Badge variant="secondary">{kind === "resource" ? "resource" : "template"}</Badge>
        {mimeType ? <Badge variant="outline">{mimeType}</Badge> : null}
      </div>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      <p className="mt-2 truncate font-mono text-xs text-muted-foreground">{target}</p>
    </div>
  );
}

function ContentPreview({ contents }: { contents: ResourceContent[] }) {
  if (contents.length === 0) {
    return <p className="text-sm text-muted-foreground">내용이 없습니다.</p>;
  }

  return (
    <section className="flex flex-col gap-3">
      {contents.map((content) => {
        const imageSrc =
          content.blob && isImageMime(content.mimeType) ? mediaSrc(content.mimeType, content.blob) : null;
        return (
          <article key={`${content.uri}-${content.mimeType ?? ""}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-medium">내용</h3>
              {content.mimeType ? (
                <span className="font-mono text-[11px] text-muted-foreground">{content.mimeType}</span>
              ) : null}
            </div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{content.uri}</p>
            {content.text ? (
              <pre className="overflow-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                {content.text}
              </pre>
            ) : null}
            {imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageSrc}
                alt={content.uri}
                className="max-h-[32rem] w-full rounded-lg border bg-muted object-contain"
              />
            ) : content.blob ? (
              <p className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                바이너리 {content.mimeType ?? "application/octet-stream"} · {content.blob.length}자 base64
              </p>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

function itemId(item: ResourceItem) {
  return item.kind === "resource" ? `resource:${item.resource.uri}` : `template:${item.template.uriTemplate}`;
}

function templateVariables(uriTemplate: string) {
  return [...uriTemplate.matchAll(/\{([^}]+)\}/g)].flatMap((match) => {
    const token = match[0];
    const name = (match[1] ?? "").replace(/^[+#./;?&]/, "").replace(/[:*].*$/, "");
    return name ? [{ token, name }] : [];
  });
}
