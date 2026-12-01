"use client";

import { Check, Copy, Download, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { exampleConfig, parseMcpConfig, serializeMcpConfig } from "@/lib/inspector/config";
import type { InspectorServer } from "@/lib/inspector/types";

type ConfigDialogProps = {
  mode: "import" | "export" | null;
  servers: InspectorServer[];
  onClose: () => void;
  onImport: (servers: InspectorServer[]) => void;
};

export function ConfigDialog({ mode, servers, onClose, onImport }: ConfigDialogProps) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        {mode === "import" ? <ImportBody onClose={onClose} onImport={onImport} /> : null}
        {mode === "export" ? <ExportBody servers={servers} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ImportBody({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (servers: InspectorServer[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function apply(text: string) {
    const parsed = parseMcpConfig(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onImport(parsed.value);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>설정 가져오기</DialogTitle>
        <DialogDescription>
          mcpServers JSON을 붙이거나 파일을 선택하세요. 가져오면 현재 서버 목록을 바꿉니다. 가져온 서버는 끊긴
          상태로 추가됩니다.
        </DialogDescription>
      </DialogHeader>
      <Textarea
        value={draft}
        spellCheck={false}
        aria-label="MCP 설정 JSON"
        placeholder={exampleConfig}
        className="min-h-64 field-sizing-fixed font-mono text-xs"
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          void file.text().then((text) => {
            setDraft(text);
            setError(null);
          });
        }}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload />
          파일
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setDraft(exampleConfig);
            setError(null);
          }}
        >
          예시
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          취소
        </Button>
        <Button type="button" onClick={() => apply(draft)}>
          가져오기
        </Button>
      </DialogFooter>
    </>
  );
}

function ExportBody({ servers }: { servers: InspectorServer[] }) {
  const serialized = serializeMcpConfig(servers);
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!serialized.ok) return;
    await navigator.clipboard.writeText(serialized.value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    if (!serialized.ok) return;
    const blob = new Blob([serialized.value], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mcp.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>설정 내보내기</DialogTitle>
        <DialogDescription>
          현재 서버 목록을 mcpServers JSON으로 내보냅니다. 환경 변수와 헤더 값이 포함됩니다.
        </DialogDescription>
      </DialogHeader>
      {serialized.ok ? (
        <Textarea
          readOnly
          value={serialized.value}
          aria-label="내보낼 MCP 설정 JSON"
          className="min-h-64 field-sizing-fixed font-mono text-xs"
        />
      ) : (
        <p className="text-sm text-destructive">{serialized.error}</p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={!serialized.ok} onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
          {copied ? "복사됨" : "복사"}
        </Button>
        <Button type="button" disabled={!serialized.ok} onClick={download}>
          <Download />
          mcp.json
        </Button>
      </DialogFooter>
    </>
  );
}
