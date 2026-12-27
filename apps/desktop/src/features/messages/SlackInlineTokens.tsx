import { useMemo } from "react";
import { HighlightedText } from "@/features/search/HighlightedText";
import { openExternalUrl } from "@/lib/externalLink";
import { useFullEmojiReady } from "@/lib/slackEmoji";
import { parseSlackText } from "@/lib/slackFormat";
import { CodeBlockCard } from "./CodeBlockCard";
import { SubteamPill } from "./SubteamPill";

const HAS_SHORTCODE_RE = /:[a-z0-9_+-]+(?:::[a-z0-9_-]+)?:/i;

interface SlackInlineTokensProps {
  text: string;
  highlightTokens: string[];
  customEmojis: Record<string, string> | null;
  jumbo?: boolean;
}

/** Renders parsed inline Slack mrkdwn tokens (bold, code, links, mentions, emojis). */
export function SlackInlineTokens({
  text,
  highlightTokens,
  customEmojis,
  jumbo = false,
}: SlackInlineTokensProps) {
  const emojiReady = useFullEmojiReady(HAS_SHORTCODE_RE.test(text));
  const tokens = useMemo(() => parseSlackText(text), [text, emojiReady]);
  const renderText = (value: string) =>
    highlightTokens.length > 0 ? <HighlightedText text={value} tokens={highlightTokens} /> : value;

  return (
    <>
      {tokens.map((token, idx) => {
        switch (token.type) {
          case "bold":
            return (
              <strong key={idx} className="font-semibold text-[var(--sl-text-primary)]">
                {token.value !== text ? (
                  <SlackInlineTokens
                    text={token.value}
                    highlightTokens={highlightTokens}
                    customEmojis={customEmojis}
                  />
                ) : (
                  renderText(token.value)
                )}
              </strong>
            );
          case "italic":
            return (
              <em key={idx}>
                {token.value !== text ? (
                  <SlackInlineTokens
                    text={token.value}
                    highlightTokens={highlightTokens}
                    customEmojis={customEmojis}
                  />
                ) : (
                  renderText(token.value)
                )}
              </em>
            );
          case "strike":
            return (
              <del key={idx} className="opacity-75">
                {token.value !== text ? (
                  <SlackInlineTokens
                    text={token.value}
                    highlightTokens={highlightTokens}
                    customEmojis={customEmojis}
                  />
                ) : (
                  renderText(token.value)
                )}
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
          case "subteam":
            return <SubteamPill key={idx} id={token.id} label={token.label} />;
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
              <span
                key={idx}
                className={jumbo ? "text-[32px] leading-[1.15]" : "text-[15px] leading-none"}
              >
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
                  className={
                    jumbo
                      ? "mx-0.5 inline-block h-8 w-8 align-middle object-contain"
                      : "mx-0.5 inline-block h-[18px] w-[18px] align-text-bottom object-contain"
                  }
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
