import { Check, Code2, Copy, Eye } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { openExternalUrl } from "@/lib/externalLink";

interface MarkdownPreviewProps {
  text: string;
}

export function MarkdownPreview({ text }: MarkdownPreviewProps) {
  const [rawMode, setRawMode] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-end gap-1.5 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5">
        <button
          type="button"
          onClick={() => setRawMode((v) => !v)}
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
        >
          {rawMode ? <Eye className="h-3 w-3" /> : <Code2 className="h-3 w-3" />}
          {rawMode ? "Rendered" : "Raw"}
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[var(--sl-presence-online)]" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="flex-1 overflow-auto p-5 text-[13.5px] leading-relaxed text-[var(--sl-text-secondary)]">
        {rawMode ? (
          <pre className="whitespace-pre-wrap font-mono text-xs text-[var(--sl-text-primary)]">
            {text}
          </pre>
        ) : (
          <div className="mx-auto max-w-4xl space-y-2.5">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => (
                  <h1 className="mt-4 mb-2 border-b border-[var(--sl-canvas-border)] pb-1 text-xl font-bold text-[var(--sl-text-primary)]">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mt-4 mb-1.5 border-b border-[var(--sl-canvas-border)]/70 pb-1 text-lg font-bold text-[var(--sl-text-primary)]">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mt-3 mb-1 text-base font-semibold text-[var(--sl-text-primary)]">
                    {children}
                  </h3>
                ),
                h4: ({ children }) => (
                  <h4 className="mt-2.5 mb-1 text-sm font-semibold text-[var(--sl-text-primary)]">
                    {children}
                  </h4>
                ),
                p: ({ children }) => <p className="my-1.5 leading-relaxed">{children}</p>,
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
                strong: ({ children }) => (
                  <strong className="font-semibold text-[var(--sl-text-primary)]">
                    {children}
                  </strong>
                ),
                ul: ({ children }) => (
                  <ul className="my-1.5 list-disc space-y-1 pl-6">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="my-1.5 list-decimal space-y-1 pl-6">{children}</ol>
                ),
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote className="my-2 border-l border-[var(--sl-text-muted)]/60 pl-3 text-[var(--sl-text-muted)]">
                    {children}
                  </blockquote>
                ),
                hr: () => <hr className="my-4 border-[var(--sl-canvas-border)]" />,
                pre: ({ children }) => (
                  <pre className="my-2 overflow-x-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 font-mono text-xs text-[var(--sl-text-primary)]">
                    {children}
                  </pre>
                ),
                code: ({ className, children }) => {
                  const isBlock = Boolean(className?.startsWith("language-"));
                  if (isBlock) {
                    return <code className="font-mono text-xs">{children}</code>;
                  }
                  return (
                    <code className="rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1 py-0.5 font-mono text-[12px] text-[var(--sl-danger-text)]">
                      {children}
                    </code>
                  );
                },
                table: ({ children }) => (
                  <div className="my-3 overflow-x-auto rounded-lg border border-[var(--sl-canvas-border)]">
                    <table className="w-full border-collapse text-left text-xs">{children}</table>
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
                tr: ({ children }) => (
                  <tr className="hover:bg-[var(--sl-canvas-hover)]/40">{children}</tr>
                ),
                th: ({ children, style }) => (
                  <th
                    style={style}
                    className="border-r border-b border-[var(--sl-canvas-border)] px-3 py-2 font-semibold last:border-r-0"
                  >
                    {children}
                  </th>
                ),
                td: ({ children, style }) => (
                  <td
                    style={style}
                    className="border-r border-[var(--sl-canvas-border)] px-3 py-1.5 last:border-r-0"
                  >
                    {children}
                  </td>
                ),
                input: ({ type, checked }) =>
                  type === "checkbox" ? (
                    <input
                      type="checkbox"
                      checked={Boolean(checked)}
                      readOnly
                      className="mr-1.5 align-middle accent-[var(--sl-link)]"
                    />
                  ) : null,
                img: ({ src, alt }) => (
                  <img
                    src={src}
                    alt={alt ?? ""}
                    loading="lazy"
                    className="my-2 max-h-96 rounded-md border border-[var(--sl-canvas-border)] object-contain"
                  />
                ),
              }}
            >
              {text}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
