"use client";

import { memo, type ComponentProps } from "react";
import ReactMarkdown, { type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";

const remarkPlugins = [remarkGfm];

const markdownClassName = [
  "text-sm leading-6 [overflow-wrap:anywhere]",
  "[&_h1]:mt-3 [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-semibold [&_h1:first-child]:mt-0",
  "[&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-[0.95rem] [&_h2]:font-semibold [&_h2:first-child]:mt-0",
  "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3:first-child]:mt-0",
  "[&_h4]:mt-2.5 [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-medium [&_h4:first-child]:mt-0",
  "[&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
  "[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5",
  "[&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5",
  "[&_ul.contains-task-list]:list-none [&_ul.contains-task-list]:pl-0",
  "[&_li]:pl-0.5 [&_li>p]:my-0",
  "[&_strong]:font-semibold",
  "[&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2",
  "[&_hr]:my-3 [&_hr]:border-foreground/20",
  "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
  "[&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-background/80 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em]",
  "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-background [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[0.85em] [&_pre]:leading-5",
  "[&_th]:border [&_th]:border-border [&_th]:bg-background/60 [&_th]:px-2 [&_th]:py-1 [&_th]:font-medium",
  "[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1",
  "[&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg",
].join(" ");

export const MarkdownMessage = memo(function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className={markdownClassName}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        components={{ a: MarkdownLink, table: MarkdownTable }}
      >
        {closeOpenFence(content)}
      </ReactMarkdown>
    </div>
  );
});

function MarkdownLink({ node, href, children, ...props }: ComponentProps<"a"> & ExtraProps) {
  void node;
  const external = href?.startsWith("http://") || href?.startsWith("https://");

  return (
    <a
      href={href}
      {...props}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer noopener" : undefined}
    >
      {children}
    </a>
  );
}

function MarkdownTable({ node, ...props }: ComponentProps<"table"> & ExtraProps) {
  void node;

  return (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs" {...props} />
    </div>
  );
}

function closeOpenFence(content: string) {
  const fences = content.match(/```/g)?.length ?? 0;
  if (fences % 2 === 0) return content;
  return `${content}\n\`\`\``;
}
