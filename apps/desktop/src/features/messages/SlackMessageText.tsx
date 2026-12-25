import { useMemo } from "react";
import { HighlightedText } from "@/features/search/HighlightedText";
import { parseSlackText, splitSlackBlocks } from "@/lib/slackFormat";

interface SlackMessageTextProps {
  text: string;
  hasAttachments?: boolean;
  highlightTokens?: string[];
}

export function SlackMessageText({
  text,
  hasAttachments = false,
  highlightTokens = [],
}: SlackMessageTextProps) {
  const blocks = useMemo(() => splitSlackBlocks(text), [text]);

  if (blocks.length === 0) {
    if (hasAttachments) return null;
    return <span className="italic text-[var(--sl-text-muted)]">(empty message)</span>;
  }

  return (
    <div className="space-y-1 text-[14px] leading-[1.46] text-[var(--sl-text-secondary)]">
      {blocks.map((block, bIdx) => {
        const content = <InlineTokens text={block.content} highlightTokens={highlightTokens} />;
        if (block.kind === "quote") {
          return (
            <blockquote
              key={bIdx}
              className="my-1 border-l border-[var(--sl-text-muted)]/60 pl-3 text-[var(--sl-text-muted)]"
            >
              {content}
            </blockquote>
          );
        }
        return (
          <div key={bIdx} className="whitespace-pre-wrap break-words">
            {content}
          </div>
        );
      })}
    </div>
  );
}

function InlineTokens({
  text,
  highlightTokens,
}: {
  text: string;
  highlightTokens: string[];
}) {
  const tokens = useMemo(() => parseSlackText(text), [text]);
  const renderText = (value: string) =>
    highlightTokens.length > 0 ? <HighlightedText text={value} tokens={highlightTokens} /> : value;

  return (
    <>
      {tokens.map((token, idx) => {
        switch (token.type) {
          case "bold":
            return (
              <strong key={idx} className="font-semibold text-[var(--sl-text-primary)]">
                {renderText(token.value)}
              </strong>
            );
          case "italic":
            return <em key={idx}>{renderText(token.value)}</em>;
          case "strike":
            return (
              <del key={idx} className="opacity-75">
                {renderText(token.value)}
              </del>
            );
          case "code":
            return (
              <code
                key={idx}
                className="rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1 py-0.5 font-mono text-[12px] text-[var(--sl-danger-text)]"
              >
                {renderText(token.value)}
              </code>
            );
          case "codeblock":
            return (
              <pre
                key={idx}
                className="my-1.5 overflow-x-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2.5 font-mono text-[12px] leading-relaxed text-[var(--sl-text-primary)]"
              >
                <code>{renderText(token.value)}</code>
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
                {renderText(token.label)}
              </a>
            );
          case "mention":
          case "channel":
            return (
              <span
                key={idx}
                className="rounded bg-[var(--sl-link)]/15 px-1 py-0.5 font-medium text-[var(--sl-link)]"
              >
                {renderText(token.label)}
              </span>
            );
          case "emoji":
            return (
              <span key={idx} className="text-[15px] leading-none">
                {token.value}
              </span>
            );
          default:
            return <span key={idx}>{renderText(token.value)}</span>;
        }
      })}
    </>
  );
}
