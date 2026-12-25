import { MessageSquareText, SmilePlus, Trash2 } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { SlackMessageText } from "./SlackMessageText";
import type { Message } from "@/types";

interface MessageItemProps {
  message: Message;
  compact: boolean;
  dateDivider: string | null;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread: (threadTs: string) => void;
  onDelete: (ts: string) => void;
}

export function MessageItem({
  message,
  compact,
  dateDivider,
  onAddReaction,
  onOpenThread,
  onDelete,
}: MessageItemProps) {
  const displayName = message.userName || message.userId || "Unknown";

  return (
    <div>
      {dateDivider && (
        <div className="relative my-4 flex items-center justify-center">
          <div className="absolute inset-x-0 h-px bg-[var(--sl-canvas-border)]" />
          <span className="relative rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-0.5 text-[11px] font-semibold text-[var(--sl-text-secondary)]">
            {dateDivider}
          </span>
        </div>
      )}

      <article
        className={
          compact
            ? "group relative flex items-start gap-2.5 px-5 py-0.5 hover:bg-[var(--sl-canvas-hover)]"
            : "group relative mt-2 flex items-start gap-2.5 px-5 py-1.5 hover:bg-[var(--sl-canvas-hover)]"
        }
      >
        {/* Left avatar or compact hover timestamp */}
        {compact ? (
          <div className="flex w-9 shrink-0 items-center justify-end pt-0.5">
            <span className="hidden font-mono text-[10px] text-[var(--sl-text-muted)] group-hover:inline">
              {formatSlackTs(message.ts)}
            </span>
          </div>
        ) : message.avatarUrl ? (
          <img
            src={message.avatarUrl}
            alt={displayName}
            className="mt-0.5 h-9 w-9 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
            {initialsFrom(displayName)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {!compact && (
            <div className="flex items-baseline gap-2">
              <span className="text-[14px] font-bold text-[var(--sl-text-primary)]">
                {displayName}
              </span>
              <span className="font-mono text-[11px] text-[var(--sl-text-muted)]">
                {formatSlackTs(message.ts)}
              </span>
              {message.editedTs && (
                <span className="text-[11px] text-[var(--sl-text-muted)]">(edited)</span>
              )}
            </div>
          )}

          <SlackMessageText text={message.text} />

          {message.reactions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {message.reactions.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => onAddReaction(message.ts, r.name)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-badge-text)] hover:border-[var(--sl-link)]"
                >
                  <span>:{r.name}:</span>
                  <span>{r.count}</span>
                </button>
              ))}
            </div>
          )}

          {message.replyCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenThread(message.threadTs || message.ts)}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--sl-link)] hover:bg-[var(--sl-canvas-elevated)] hover:underline"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              {message.replyCount} {message.replyCount === 1 ? "reply" : "replies"}
            </button>
          )}
        </div>

        {/* Floating Slack hover action bar */}
        <div className="absolute -top-3 right-5 hidden items-center gap-0.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 shadow-sm group-hover:flex">
          <button
            type="button"
            title="Add +1 reaction"
            onClick={() => onAddReaction(message.ts, "+1")}
            className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
          >
            <SmilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Reply in thread"
            onClick={() => onOpenThread(message.threadTs || message.ts)}
            className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete message"
            onClick={() => onDelete(message.ts)}
            className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    </div>
  );
}
