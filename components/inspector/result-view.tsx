import { Badge } from "@/components/ui/badge";
import { isAudioMime, isImageMime, mediaSrc } from "@/lib/inspector/media";

type ResultViewProps = {
  value: unknown;
};

type ContentBlock =
  | { kind: "text"; text: string }
  | { kind: "image"; src: string; mimeType: string }
  | { kind: "audio"; src: string; mimeType: string };

export function ResultView({ value }: ResultViewProps) {
  const blocks = contentBlocks(value);
  const failed = isRecord(value) && value.isError === true;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="text-xs font-medium">결과</h3>
        {failed ? <Badge variant="destructive">오류</Badge> : null}
      </div>
      {blocks.length > 0 ? (
        blocks.map((block, index) => <ContentBlockView key={`${block.kind}-${index}`} block={block} />)
      ) : (
        <pre className="overflow-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
          {stringify(value)}
        </pre>
      )}
      {blocks.length > 0 ? (
        <details className="rounded-lg border bg-muted/30">
          <summary className="cursor-pointer px-3 py-2 text-xs text-muted-foreground">JSON</summary>
          <pre className="overflow-auto border-t p-3 font-mono text-xs leading-relaxed">{stringify(value)}</pre>
        </details>
      ) : null}
    </section>
  );
}

function ContentBlockView({ block }: { block: ContentBlock }) {
  if (block.kind === "text") {
    return <p className="rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-wrap">{block.text}</p>;
  }
  if (block.kind === "audio") {
    return (
      <figure className="flex flex-col gap-1.5">
        <audio controls src={block.src} className="w-full">
          이 브라우저는 오디오를 재생할 수 없습니다.
        </audio>
        <figcaption className="font-mono text-[11px] text-muted-foreground">{block.mimeType}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="flex flex-col gap-1.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={block.src}
        alt="도구 결과 이미지"
        className="max-h-[32rem] w-full rounded-lg border bg-muted object-contain"
      />
      <figcaption className="font-mono text-[11px] text-muted-foreground">{block.mimeType}</figcaption>
    </figure>
  );
}

function contentBlocks(value: unknown): ContentBlock[] {
  if (!isRecord(value) || !Array.isArray(value.content)) return [];
  return value.content.flatMap((item) => parseBlock(item));
}

function parseBlock(value: unknown): ContentBlock[] {
  if (!isRecord(value) || typeof value.type !== "string") return [];

  if (value.type === "text" && typeof value.text === "string") {
    return [{ kind: "text", text: value.text }];
  }

  if (value.type === "image" || value.type === "audio") {
    const mimeType = typeof value.mimeType === "string" ? value.mimeType : value.type === "audio" ? "audio/mpeg" : "image/png";
    const data = typeof value.data === "string" ? value.data : "";
    const src = mediaSrc(mimeType, data);
    if (!src) return [];
    return value.type === "audio" || isAudioMime(mimeType)
      ? [{ kind: "audio", src, mimeType }]
      : [{ kind: "image", src, mimeType }];
  }

  if (value.type === "resource" && isRecord(value.resource)) {
    return parseEmbedded(value.resource);
  }

  return [];
}

function parseEmbedded(resource: Record<string, unknown>): ContentBlock[] {
  const mimeType = typeof resource.mimeType === "string" ? resource.mimeType : undefined;
  if (typeof resource.text === "string" && resource.text && !isImageMime(mimeType)) {
    return [{ kind: "text", text: resource.text }];
  }
  const data = typeof resource.blob === "string" ? resource.blob : typeof resource.data === "string" ? resource.data : "";
  const src = mimeType ? mediaSrc(mimeType, data) : null;
  if (!src || !mimeType) return [];
  if (isImageMime(mimeType)) return [{ kind: "image", src, mimeType }];
  if (isAudioMime(mimeType)) return [{ kind: "audio", src, mimeType }];
  return [];
}

function stringify(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value, redactMedia, 2);
}

function redactMedia(key: string, value: unknown) {
  if ((key === "data" || key === "blob") && typeof value === "string" && value.length > 120) {
    return `[base64 ${value.length} chars]`;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
