import { useMemo, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { openExternalUrl } from "@/lib/externalLink";

interface CanvasPreviewProps {
  markdown: string;
  onToggleTask: (taskIndex: number) => void;
}

/** Renders Slack Canvas Markdown using full GFM (headings, tables, links, code, interactive checklists). */
export function CanvasPreview({ markdown, onToggleTask }: CanvasPreviewProps) {
  const toggleRef = useRef(onToggleTask);
  toggleRef.current = onToggleTask;
  const taskCounterRef = useRef(0);
  taskCounterRef.current = 0;

  const components = useMemo<Components>(
    () => ({
      h1: ({ children }) => (
        <h1 className="mt-5 mb-2.5 border-b border-[var(--sl-canvas-border)] pb-1.5 text-[22px] font-bold tracking-tight text-[var(--sl-text-primary)] first:mt-0">
          {children}
        </h1>
      ),
      h2: ({ children }) => (
        <h2 className="mt-5 mb-2 text-[18px] font-bold text-[var(--sl-text-primary)] first:mt-0">
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 className="mt-4 mb-1.5 text-[15.5px] font-semibold text-[var(--sl-text-primary)] first:mt-0">
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="mt-3 mb-1 text-sm font-semibold text-[var(--sl-text-primary)]">
          {children}
        </h4>
      ),
      p: ({ children }) => <p className="my-2 leading-7">{children}</p>,
      a: ({ href, children }) => (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => {
            if (href) {
              e.preventDefault();
              void openExternalUrl(href);
            }
          }}
          className="text-[var(--sl-link)] hover:underline"
        >
          {children}
        </a>
      ),
      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
      em: ({ children }) => <em className="italic">{children}</em>,
      del: ({ children }) => (
        <del className="text-[var(--sl-text-muted)] line-through">{children}</del>
      ),
      ul: ({ className, children }) => (
        <ul
          className={
            className?.includes("contains-task-list")
              ? "my-2 list-none space-y-1.5 pl-0"
              : "my-2 list-disc space-y-1 pl-6"
          }
        >
          {children}
        </ul>
      ),
      ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-6">{children}</ol>,
      li: ({ className, children }) => (
        <li
          className={
            className?.includes("task-list-item")
              ? "flex items-start gap-2 leading-7"
              : "leading-7"
          }
        >
          {children}
        </li>
      ),
      blockquote: ({ children }) => (
        <blockquote className="my-2.5 rounded-md bg-[var(--sl-canvas-surface)] px-4 py-2 text-[13.5px] text-[var(--sl-text-secondary)]">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="my-5 border-[var(--sl-canvas-border)]" />,
      pre: ({ children }) => (
        <pre className="my-3 overflow-x-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5 font-mono text-xs leading-relaxed text-[var(--sl-text-primary)]">
          {children}
        </pre>
      ),
      code: ({ className, children }) => {
        if (className?.startsWith("language-")) {
          return <code className="font-mono text-xs">{children}</code>;
        }
        return (
          <code className="rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 font-mono text-[12.5px] text-[var(--sl-danger-text)]">
            {children}
          </code>
        );
      },
      table: ({ children }) => (
        <div className="my-3 overflow-x-auto rounded-lg border border-[var(--sl-canvas-border)]">
          <table className="w-full border-collapse text-left text-[13px]">{children}</table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-[var(--sl-canvas-surface)] text-[var(--sl-text-primary)]">
          {children}
        </thead>
      ),
      tbody: ({ children }) => (
        <tbody className="divide-y divide-[var(--sl-canvas-border)]">{children}</tbody>
      ),
      th: ({ children }) => (
        <th className="border-r border-b border-[var(--sl-canvas-border)] px-3 py-2 font-semibold last:border-r-0">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="border-r border-[var(--sl-canvas-border)] px-3 py-2 last:border-r-0">
          {children}
        </td>
      ),
      input: ({ type, checked }) => {
        if (type !== "checkbox") return null;
        const currentIdx = taskCounterRef.current++;
        return (
          <input
            type="checkbox"
            data-canvas-task-line={currentIdx}
            checked={Boolean(checked)}
            onChange={() => toggleRef.current(currentIdx)}
            className="mt-1.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-[var(--sl-accent)]"
          />
        );
      },
      img: ({ src, alt }) => (
        <img
          src={src}
          alt={alt ?? ""}
          loading="lazy"
          className="my-3 max-h-96 rounded-lg border border-[var(--sl-canvas-border)] object-contain"
        />
      ),
    }),
    [],
  );

  if (!markdown.trim()) {
    return (
      <div
        data-canvas-preview="true"
        className="py-8 text-sm italic text-[var(--sl-text-muted)]"
      >
        This canvas is empty. Click Edit to start writing.
      </div>
    );
  }

  return (
    <div
      data-canvas-preview="true"
      className="space-y-2 text-[14.5px] leading-7 text-[var(--sl-text-primary)]"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
