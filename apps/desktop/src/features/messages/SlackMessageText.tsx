import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { isJumbomojiMessage } from "@/lib/jumbomoji";
import { useFullEmojiReady } from "@/lib/slackEmoji";
import { closeTruncatedCodeFence, splitSlackBlocks } from "@/lib/slackFormat";
import { useAppStore } from "@/stores/useAppStore";
import { SlackInlineTokens as InlineTokens } from "./SlackInlineTokens";

interface SlackMessageTextProps {
  text: string;
  hasAttachments?: boolean;
  highlightTokens?: string[];
  collapsible?: boolean;
}

const COLLAPSE_LINE_LIMIT = 12;

export function SlackMessageText({
  text,
  hasAttachments = false,
  highlightTokens = [],
  collapsible = true,
}: SlackMessageTextProps) {
  const [expanded, setExpanded] = useState(false);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  const lines = useMemo(() => (text ? text.split("\n") : []), [text]);
  const isLong = collapsible && lines.length > COLLAPSE_LINE_LIMIT;
  const visibleText =
    isLong && !expanded
      ? closeTruncatedCodeFence(lines.slice(0, COLLAPSE_LINE_LIMIT).join("\n"))
      : text;
  const blocks = useMemo(() => splitSlackBlocks(visibleText), [visibleText]);

  const emojiReady = useFullEmojiReady(/:[a-z0-9_+-]+(?:::[a-z0-9_-]+)?:/i.test(text));
  const jumbo = useMemo(
    () => !hasAttachments && highlightTokens.length === 0 && isJumbomojiMessage(text, customEmojis),
    [hasAttachments, highlightTokens.length, text, customEmojis, emojiReady],
  );

  if (jumbo) {
    return (
      <div
        data-jumbomoji="true"
        className="flex flex-wrap items-center gap-1 py-0.5 text-[32px] leading-[1.15]"
      >
        <InlineTokens
          text={text.trim()}
          highlightTokens={highlightTokens}
          customEmojis={customEmojis}
          jumbo
        />
      </div>
    );
  }

  if (blocks.length === 0) {
    if (hasAttachments) return null;
    return <span className="italic text-[var(--sl-text-muted)]">(empty message)</span>;
  }

  return (
    <div className="space-y-1.5 text-[14px] leading-[1.5] text-[var(--sl-text-secondary)]">
      {blocks.map((block, bIdx) => {
        if (block.kind === "heading") {
          return (
            <div
              key={bIdx}
              className="pt-2 text-[14.5px] font-bold leading-snug text-[var(--sl-text-primary)] first:pt-0"
            >
              <InlineTokens
                text={block.content}
                highlightTokens={highlightTokens}
                customEmojis={customEmojis}
              />
            </div>
          );
        }
        if (block.kind === "divider") {
          return <hr key={bIdx} className="my-2 border-[var(--sl-canvas-border)]" />;
        }
        if (block.kind === "table") {
          const rows = block.content
            .split("\n")
            .map((r) =>
              r
                .replace(/^\||\|$/g, "")
                .split("|")
                .map((c) => c.trim()),
            )
            .filter((r) => r.length > 0 && !r.every((c) => /^:?-{2,}:?$/.test(c)));
          if (rows.length === 0) return null;
          const [header, ...body] = rows;
          return (
            <div
              key={bIdx}
              className="my-2 overflow-x-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/45"
            >
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
                    {header.map((cell, ci) => (
                      <th
                        key={ci}
                        className="border-r border-[var(--sl-canvas-border)] px-3 py-2 font-semibold text-[var(--sl-text-primary)] last:border-r-0"
                      >
                        <InlineTokens
                          text={cell}
                          highlightTokens={highlightTokens}
                          customEmojis={customEmojis}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sl-canvas-border)]">
                  {body.map((row, ri) => (
                    <tr key={ri}>
                      {header.map((_, ci) => (
                        <td
                          key={ci}
                          className="border-r border-[var(--sl-canvas-border)] px-3 py-2 align-top last:border-r-0"
                        >
                          <InlineTokens
                            text={row[ci] ?? ""}
                            highlightTokens={highlightTokens}
                            customEmojis={customEmojis}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.kind === "quote") {
          return (
            <blockquote
              key={bIdx}
              className="my-1 border-l border-[var(--sl-text-muted)]/60 pl-3 text-[var(--sl-text-muted)]"
            >
              <InlineTokens
                text={block.content}
                highlightTokens={highlightTokens}
                customEmojis={customEmojis}
              />
            </blockquote>
          );
        }
        if (block.kind === "bullet_list") {
          const items = block.content.split("\n");
          return (
            <ul key={bIdx} className="my-1 list-disc space-y-0.5 pl-5">
              {items.map((item, i) => (
                <li key={i}>
                  <InlineTokens
                    text={item}
                    highlightTokens={highlightTokens}
                    customEmojis={customEmojis}
                  />
                </li>
              ))}
            </ul>
          );
        }
        if (block.kind === "ordered_list") {
          const items = block.content.split("\n");
          return (
            <ol key={bIdx} className="my-1 list-decimal space-y-0.5 pl-5">
              {items.map((item, i) => (
                <li key={i}>
                  <InlineTokens
                    text={item}
                    highlightTokens={highlightTokens}
                    customEmojis={customEmojis}
                  />
                </li>
              ))}
            </ol>
          );
        }
        return (
          <div key={bIdx} className="whitespace-pre-wrap break-words">
            <InlineTokens
              text={block.content}
              highlightTokens={highlightTokens}
              customEmojis={customEmojis}
            />
          </div>
        );
      })}

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-[var(--sl-link)] hover:underline"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              Show more ({lines.length - COLLAPSE_LINE_LIMIT} more lines){" "}
              <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
