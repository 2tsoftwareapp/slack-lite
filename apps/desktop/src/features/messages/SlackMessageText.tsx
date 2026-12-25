import { useMemo } from "react";
import { parseSlackText } from "@/lib/slackFormat";

interface SlackMessageTextProps {
  text: string;
}

export function SlackMessageText({ text }: SlackMessageTextProps) {
  const tokens = useMemo(() => parseSlackText(text), [text]);

  if (tokens.length === 0) {
    return <span className="italic text-[var(--sl-text-muted)]">(empty message)</span>;
  }

  return (
    <div className="whitespace-pre-wrap break-words text-[14px] leading-[1.46] text-[var(--sl-text-secondary)]">
      {tokens.map((token, idx) => {
        switch (token.type) {
          case "bold":
            return (
              <strong key={idx} className="font-semibold text-[var(--sl-text-primary)]">
                {token.value}
              </strong>
            );
          case "italic":
            return <em key={idx}>{token.value}</em>;
          case "strike":
            return (
              <del key={idx} className="opacity-75">
                {token.value}
              </del>
            );
          case "code":
            return (
              <code
                key={idx}
                className="rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1 py-0.5 font-mono text-[12px] text-[var(--sl-danger-text)]"
              >
                {token.value}
              </code>
            );
          case "codeblock":
            return (
              <pre
                key={idx}
                className="my-1.5 overflow-x-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2.5 font-mono text-[12px] leading-relaxed text-[var(--sl-text-primary)]"
              >
                <code>{token.value}</code>
              </pre>
            );
          case "link":
            return (
              <a
                key={idx}
                href={token.href}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--sl-link)] hover:underline"
              >
                {token.label}
              </a>
            );
          case "mention":
          case "channel":
            return (
              <span
                key={idx}
                className="rounded bg-[var(--sl-link)]/15 px-1 py-0.5 font-medium text-[var(--sl-link)]"
              >
                {token.label}
              </span>
            );
          default:
            return <span key={idx}>{token.value}</span>;
        }
      })}
    </div>
  );
}
