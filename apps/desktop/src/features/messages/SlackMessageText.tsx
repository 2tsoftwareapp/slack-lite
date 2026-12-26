import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { HighlightedText } from "@/features/search/HighlightedText";
import { openExternalUrl } from "@/lib/externalLink";
import { closeTruncatedCodeFence, parseSlackText, splitSlackBlocks } from "@/lib/slackFormat";
import { useAppStore } from "@/stores/useAppStore";
import { CodeBlockCard } from "./CodeBlockCard";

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

function InlineTokens({
  text,
  highlightTokens,
  customEmojis,
}: {
  text: string;
  highlightTokens: string[];
  customEmojis: Record<string, string> | null;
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
          case "codeblock": {
            const firstNewline = token.value.indexOf("\n");
            const firstLine = firstNewline >= 0 ? token.value.slice(0, firstNewline).trim() : "";
            const hasLang = firstNewline >= 0 && /^[a-z0-9_+#.-]{1,16}$/i.test(firstLine);
            const lang = hasLang ? firstLine : null;
            const code = hasLang ? token.value.slice(firstNewline + 1) : token.value;
            return (
              <CodeBlockCard
                key={idx}
                code={code}
                language={lang}
                highlightTokens={highlightTokens}
              />
            );
          }
          case "link":
            return (
              <a
                key={idx}
                href={token.href}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  e.preventDefault();
                  void openExternalUrl(token.href);
                }}
                className="text-[var(--sl-link)] hover:underline"
              >
                {renderText(token.label)}
              </a>
            );
          case "broadcast":
            return (
              <span
                key={idx}
                className="rounded px-1 py-0.5 font-semibold"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--sl-presence-warn) 22%, transparent)",
                  color: "var(--sl-presence-warn)",
                }}
              >
                {renderText(token.label)}
              </span>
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
          case "custom_emoji": {
            const url = customEmojis?.[token.name];
            if (url) {
              return (
                <img
                  key={idx}
                  src={url}
                  alt={`:${token.name}:`}
                  title={`:${token.name}:`}
                  loading="lazy"
                  className="mx-0.5 inline-block h-[18px] w-[18px] align-text-bottom object-contain"
                />
              );
            }
            return <span key={idx}>{`:${token.name}:`}</span>;
          }
          default:
            return <span key={idx}>{renderText(token.value)}</span>;
        }
      })}
    </>
  );
}
