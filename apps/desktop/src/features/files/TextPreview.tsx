import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";

interface TextPreviewProps {
  text: string;
  fileName: string;
}

export function TextPreview({ text, fileName }: TextPreviewProps) {
  const isJson = fileName.toLowerCase().endsWith(".json");
  const [prettyJson, setPrettyJson] = useState(isJson);
  const [copied, setCopied] = useState(false);

  const displayText = useMemo(() => {
    if (!isJson || !prettyJson) return text;
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }, [isJson, prettyJson, text]);

  const lines = useMemo(() => displayText.replace(/\r\n/g, "\n").split("\n"), [displayText]);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(displayText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-[11px] text-[var(--sl-text-muted)]">
        <span>{lines.length} lines</span>
        <div className="flex items-center gap-1.5">
          {isJson && (
            <button
              type="button"
              onClick={() => setPrettyJson((v) => !v)}
              className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
            >
              {prettyJson ? "Raw JSON" : "Pretty JSON"}
            </button>
          )}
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

      <div className="flex-1 overflow-auto bg-[var(--sl-canvas-bg)] p-3 font-mono text-xs leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-[var(--sl-canvas-hover)]/40">
                <td className="w-10 select-none pr-3 text-right align-top text-[11px] text-[var(--sl-text-muted)]">
                  {idx + 1}
                </td>
                <td className="whitespace-pre-wrap break-all text-[var(--sl-text-primary)]">
                  {line || " "}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
