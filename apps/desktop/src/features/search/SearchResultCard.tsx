import { useRef, useState } from "react";
import { FileText, Hash, Lock, MessageSquareText } from "lucide-react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { formatReactionLabel } from "@/lib/slackEmoji";
import type { SearchHit } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { SlackMessageText } from "@/features/messages/SlackMessageText";
import { HighlightedText } from "./HighlightedText";
import { KIND_META } from "./searchKinds";

interface SearchResultCardProps {
  hit: SearchHit;
  tokens: string[];
  channel: Conversation | null;
  onOpen: (() => void) | null;
}

const EXPAND_THRESHOLD = 220;

export function SearchResultCard({ hit, tokens, channel, onOpen }: SearchResultCardProps) {
  const [expanded, setExpanded] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  useKeyBindings(
    [
      { key: KEYS.ENTER, handler: () => onOpen?.() },
      { key: KEYS.SPACE, handler: () => onOpen?.() },
    ],
    { targetRef: bodyRef, enabled: Boolean(onOpen) },
  );
  const { message, kind, source } = hit;
  const meta = KIND_META[kind];
  const KindIcon = meta.icon;

  const cleanText = message.text.replace(/[\ue000\ue001]/g, "");
  const isLong = cleanText.length > EXPAND_THRESHOLD || cleanText.split("\n").length > 3;
  const isThread = Boolean(message.threadTs && message.threadTs !== message.ts);

  const channelName = channel ? formatConversationName(channel) : null;
  const isDm = channel?.conversationType === "im" || channel?.conversationType === "mpim";
  const isPrivate = channel?.conversationType === "private_channel";

  return (
    <article
      className="group relative rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-5 py-4 transition-colors hover:border-[var(--sl-composer-focus-border)] hover:bg-[var(--sl-canvas-elevated)]"
      style={{ borderLeftWidth: "3px", borderLeftColor: meta.color }}
    >
      <div className="flex items-start gap-4">
        {/* Left date/time gutter matching real Slack search cards */}
        <div className="w-16 shrink-0 pt-0.5 text-[11px] leading-snug text-[var(--sl-text-muted)]">
          <div className="font-medium text-[var(--sl-text-secondary)]">
            {formatSlackDate(message.ts)}
          </div>
          <div className="mt-0.5 text-[11px]">at {formatSlackTs(message.ts)}</div>
        </div>

        {/* Right Slack message card body */}
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="font-bold text-[var(--sl-text-primary)]">
              {message.userName || message.userId || "Unknown"}
            </span>

            {channelName && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--sl-text-muted)]">
                {isThread && <span>Thread in</span>}
                {isDm ? (
                  <span>Direct Message with {channelName}</span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 font-medium text-[var(--sl-text-secondary)]">
                    {isPrivate ? <Lock className="h-3 w-3" /> : <Hash className="h-3 w-3" />}
                    {channelName}
                  </span>
                )}
              </span>
            )}

            <div className="ml-auto flex items-center gap-2">
              {onOpen && (
                <button
                  type="button"
                  onClick={onOpen}
                  className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)] opacity-0 transition-opacity hover:border-[var(--sl-link)] hover:text-[var(--sl-text-primary)] group-hover:opacity-100"
                >
                  {isThread ? "View in thread" : "View in channel"}
                </button>
              )}
              <span
                title={meta.description}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                style={{ color: meta.color, borderColor: meta.color }}
              >
                <KindIcon className="h-2.5 w-2.5" />
                {source === "both" ? "Official + Local" : meta.label}
              </span>
            </div>
          </div>

          {/* Real Slack rich message formatting (mentions, inline code, bullets, links) + highlights */}
          <div
            ref={bodyRef}
            role={onOpen ? "button" : undefined}
            tabIndex={onOpen ? 0 : undefined}
            onClick={onOpen ?? undefined}
            className={onOpen ? "cursor-pointer" : undefined}
          >
            <div className={expanded ? undefined : "line-clamp-4 overflow-hidden"}>
              <SlackMessageText
                text={cleanText}
                hasAttachments={message.files.length > 0 || message.attachments.length > 0}
                highlightTokens={tokens}
              />
            </div>
            {message.editedTs && (
              <span className="text-[11px] text-[var(--sl-text-muted)]">(edited)</span>
            )}
          </div>

          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 text-xs text-[var(--sl-text-muted)] hover:text-[var(--sl-link)] hover:underline"
            >
              {expanded ? "Show less" : "... Show more"}
            </button>
          )}

          {message.files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {message.files.map((file) => (
                <span
                  key={file.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />
                  <HighlightedText text={file.title || file.name} tokens={tokens} />
                </span>
              ))}
            </div>
          )}

          {(message.reactions.length > 0 || message.replyCount > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {message.reactions.map((r) => (
                <span
                  key={r.name}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 text-xs text-[var(--sl-badge-text)]"
                >
                  <span>{formatReactionLabel(r.name)}</span>
                  <span className="font-mono text-[11px]">{r.count}</span>
                </span>
              ))}
              {message.replyCount > 0 && (
                <button
                  type="button"
                  onClick={onOpen ?? undefined}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 text-xs text-[var(--sl-text-secondary)] hover:border-[var(--sl-link)]"
                >
                  <MessageSquareText className="h-3 w-3" />
                  <span className="font-mono text-[11px]">{message.replyCount}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
