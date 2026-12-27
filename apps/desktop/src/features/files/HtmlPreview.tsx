import { Check, Code2, Copy, Eye, RotateCw } from "lucide-react";
import { useState } from "react";

interface HtmlPreviewProps {
  text: string;
  fileName: string;
  reloadKey?: number;
  onReload?: () => void;
}

export function HtmlPreview({ text, fileName, reloadKey = 0, onReload }: HtmlPreviewProps) {
  const [rawMode, setRawMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [localReload, setLocalReload] = useState(0);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-[11px] text-[var(--sl-text-muted)]">
        <span>Sandboxed HTML preview (scripts disabled)</span>
        <div className="flex items-center gap-1.5">
          {!rawMode && (
            <button
              type="button"
              title="Reload HTML view"
              onClick={() => {
                setLocalReload((n) => n + 1);
                onReload?.();
              }}
              className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
            >
              <RotateCw className="h-3 w-3" />
              Reload
            </button>
          )}
          <button
            type="button"
            onClick={() => setRawMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
          >
            {rawMode ? <Eye className="h-3 w-3" /> : <Code2 className="h-3 w-3" />}
            {rawMode ? "Rendered" : "Source"}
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
      </div>

      {rawMode ? (
        <div className="flex-1 overflow-auto bg-[var(--sl-canvas-bg)] p-4">
          <pre className="whitespace-pre-wrap break-all font-mono text-xs text-[var(--sl-text-primary)]">
            {text}
          </pre>
        </div>
      ) : (
        <iframe
          key={`${reloadKey}-${localReload}`}
          title={fileName}
          srcDoc={text}
          sandbox=""
          className="h-full w-full flex-1 border-0 bg-white"
        />
      )}
    </div>
  );
}
