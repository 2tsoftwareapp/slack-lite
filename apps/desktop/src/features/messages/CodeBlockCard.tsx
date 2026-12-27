import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { HighlightedText } from "@/features/search/HighlightedText";

interface CodeBlockCardProps {
  code: string;
  language?: string | null;
  highlightTokens?: string[];
}

function detectLanguageLabel(code: string, explicit?: string | null): string {
  if (explicit && explicit.trim()) {
    const clean = explicit.trim();
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }
  const sample = code.trim();
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)\b/i.test(sample)) return "SQL";
  if (/^\s*[{[]/.test(sample) && /"\w+"\s*:/.test(sample)) return "JSON";
  if (
    /\b(public|private|protected)\s+(class|static|void)\b|StringUtils\.|System\.out/.test(sample)
  ) {
    return "Java";
  }
  if (/\b(const|let|interface|export\s+(function|const)|import\s+.*from)\b/.test(sample)) {
    return "TypeScript";
  }
  if (/\b(fn\s+\w+|let\s+mut|impl\s+|pub\s+async)\b/.test(sample)) return "Rust";
  if (/\b(def\s+\w+|import\s+\w+\n|from\s+\w+\s+import)\b/.test(sample)) return "Python";
  return "Code";
}

export function CodeBlockCard({ code, language, highlightTokens = [] }: CodeBlockCardProps) {
  const [copied, setCopied] = useState(false);
  const label = detectLanguageLabel(code, language);
  const lines = code.replace(/\r\n/g, "\n").split("\n");

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)]/70 px-3 py-1.5 text-[11px] text-[var(--sl-text-muted)]">
        <span className="font-medium">{label}</span>
        <button
          type="button"
          title="Copy code"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--sl-presence-online)]" />
              Copied
            </>
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="overflow-x-auto px-3 py-2.5 font-mono text-[12px] leading-relaxed text-[var(--sl-text-primary)]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx}>
                <td className="w-7 select-none pr-3 text-right align-top text-[11px] text-[var(--sl-text-muted)]/70">
                  {idx + 1}
                </td>
                <td className="whitespace-pre">
                  {highlightTokens.length > 0 ? (
                    <HighlightedText text={line || " "} tokens={highlightTokens} />
                  ) : (
                    line || " "
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
