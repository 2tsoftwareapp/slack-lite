import { memo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { SlackMessageText } from "./SlackMessageText";
import { MessageAttachments } from "./MessageAttachments";
import { MessageEditBox } from "./MessageEditBox";
import { MessageHoverToolbar } from "./MessageHoverToolbar";
import { MessageDateDivider, MessageUnreadDivider, type DateJumpOption } from "./MessageDateDivider";
import { MessageReactionsBar } from "./MessageReactionsBar";
import type { Message } from "@/types";

interface MessageItemProps {
  message: Message;
  compact: boolean;
  isOwn: boolean;
  ownUserId: string | null;
  focused?: boolean;
  isUnreadStart?: boolean;
  highlightTokens?: string[];
  dateDivider: string | null;
  dateOptions: DateJumpOption[];
  onJumpToTs: (ts: string) => void;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread: (threadTs: string) => void;
  onForward: (message: Message) => void;
  onPin: (ts: string) => void;
  onMarkUnread?: (ts: string) => void;
  onClearUnread?: () => void;
  onEdit: (ts: string, text: string) => Promise<boolean>;
  onDelete: (ts: string) => void;
}

export const MessageItem = memo(function MessageItem({
  message, compact, isOwn, ownUserId, focused = false, isUnreadStart = false,
  highlightTokens, dateDivider, dateOptions, onJumpToTs, onAddReaction,
  onOpenThread, onForward, onPin, onMarkUnread, onClearUnread, onEdit, onDelete,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const density = useAppStore((s) => s.messageDensity);
  const workspaceUrl = useAppStore(
    (s) => s.workspaces.find((w) => w.id === message.workspaceId)?.url ?? null,
  );
  const isSaved = useAppStore((s) =>
    (s.savedByWorkspace[message.workspaceId] ?? []).some(
      (m) => m.channelId === message.channelId && m.ts === message.ts,
    ),
  );
  const toggleSaveMessage = useAppStore((s) => s.toggleSaveMessage);

  const displayName = message.userName || message.userId || "Unknown";
  const hasAttachments = message.files.length > 0 || message.attachments.length > 0;
  const fullTimestamp = `${formatSlackDate(message.ts)} at ${formatSlackTs(message.ts)}`;
  const isCompactMode = density === "compact";
  const isSending = message.optimisticStatus === "sending";
  const isFailed = message.optimisticStatus === "failed";

  const handleCopy = () => {
    void navigator.clipboard?.writeText(message.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleCopyLink = () => {
    const base = workspaceUrl?.replace(/\/$/, "") || "https://app.slack.com";
    const pTs = message.ts.replace(".", "");
    void navigator.clipboard?.writeText(`${base}/archives/${message.channelId}/p${pTs}`);
  };

  return (
    <div>
      {dateDivider && (
        <MessageDateDivider label={dateDivider} dateOptions={dateOptions} onJumpToTs={onJumpToTs} />
      )}
      {isUnreadStart && <MessageUnreadDivider onClear={onClearUnread} />}

      <article
        data-ts={message.ts}
        data-optimistic-status={message.optimisticStatus}
        onClick={(e) => {
          if (e.altKey && onMarkUnread) {
            e.preventDefault();
            onMarkUnread(message.ts);
          }
        }}
        className={
          (isCompactMode || compact
            ? "group relative flex items-start gap-2.5 px-5 py-0.5 hover:bg-[var(--sl-canvas-hover)]"
            : "group relative mt-1.5 flex items-start gap-2.5 px-5 py-1.5 hover:bg-[var(--sl-canvas-hover)]") +
          (focused ? " sl-msg-focused" : "") +
          (isSending ? " opacity-60 transition-opacity" : "")
        }
      >
        {isCompactMode ? (
          <time
            title={fullTimestamp}
            className="w-11 shrink-0 pt-0.5 text-right font-mono text-[11px] text-[var(--sl-text-muted)]"
          >
            {formatSlackTs(message.ts)}
          </time>
        ) : compact ? (
          <div className="flex w-9 shrink-0 items-center justify-end pt-1">
            <span
              title={fullTimestamp}
              className="hidden font-mono text-[10px] text-[var(--sl-text-muted)] group-hover:inline"
            >
              {formatSlackTs(message.ts)}
            </span>
          </div>
        ) : message.avatarUrl ? (
          <img
            src={message.avatarUrl}
            alt={displayName}
            loading="lazy"
            className="mt-0.5 h-9 w-9 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
            {initialsFrom(displayName)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {!isCompactMode && !compact && (
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold leading-snug text-[var(--sl-text-primary)]">
                {displayName}
              </span>
              <time
                title={fullTimestamp}
                className="text-[12px] text-[var(--sl-text-muted)] hover:underline"
              >
                {formatSlackTs(message.ts)}
              </time>
            </div>
          )}

          {editing ? (
            <MessageEditBox
              initialText={message.text}
              onSave={(text) => onEdit(message.ts, text)}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div>
              {isCompactMode && (
                <span
                  className="mr-1.5 text-[14px] font-bold"
                  style={{ color: isOwn ? "var(--sl-presence-warn)" : "var(--sl-link)" }}
                >
                  {displayName}
                </span>
              )}
              <div className={isCompactMode ? "inline" : undefined}>
                <SlackMessageText text={message.text} hasAttachments={hasAttachments} highlightTokens={highlightTokens} />
              </div>
              {message.editedTs && (
                <span className="ml-1 text-[11px] text-[var(--sl-text-muted)]">(edited)</span>
              )}
              {isSending && (
                <span className="ml-1.5 text-[11px] text-[var(--sl-text-muted)]">Sending…</span>
              )}
              {isFailed && (
                <span className="mt-1 inline-flex items-center gap-2 text-[11px] text-[var(--sl-danger-text)]">
                  <span>Failed to send</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(message.ts);
                      void useAppStore.getState().sendMessage(message.text, message.threadTs ?? undefined);
                    }}
                    className="font-semibold underline hover:opacity-80"
                  >
                    Retry
                  </button>
                  <button type="button" onClick={() => onDelete(message.ts)} className="underline hover:opacity-80">
                    Dismiss
                  </button>
                </span>
              )}
            </div>
          )}

          <MessageAttachments
            workspaceId={message.workspaceId}
            files={message.files}
            attachments={message.attachments}
            highlightTokens={highlightTokens}
          />

          <MessageReactionsBar
            reactions={message.reactions}
            ownUserId={ownUserId}
            onReact={(name) => onAddReaction(message.ts, name)}
          />

          {message.replyCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenThread(message.threadTs || message.ts)}
              className="group/thread mt-1.5 inline-flex max-w-md items-center gap-2 rounded-md border border-transparent px-2 py-1 text-xs transition-colors hover:border-[var(--sl-canvas-border)] hover:bg-[var(--sl-canvas-bg)]"
            >
              <span className="flex -space-x-1">
                {message.avatarUrl ? (
                  <img
                    src={message.avatarUrl}
                    alt=""
                    className="h-5 w-5 rounded border border-[var(--sl-canvas-bg)] object-cover"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded border border-[var(--sl-canvas-bg)] bg-[var(--sl-badge-bg)] text-[9px] font-bold text-[var(--sl-text-primary)]">
                    {initialsFrom(displayName)}
                  </span>
                )}
              </span>
              <span className="font-bold text-[var(--sl-link)]">
                {message.replyCount} {message.replyCount === 1 ? "reply" : "replies"}
              </span>
              <span className="text-[11px] text-[var(--sl-text-muted)]">View thread</span>
              <ChevronRight className="ml-auto h-3.5 w-3.5 text-[var(--sl-text-muted)] opacity-60 group-hover/thread:opacity-100" />
            </button>
          )}
        </div>

        {!editing && !isSending && !isFailed && (
          <MessageHoverToolbar
            isOwn={isOwn}
            copied={copied}
            saved={isSaved}
            onReact={(name) => onAddReaction(message.ts, name)}
            onReply={() => onOpenThread(message.threadTs || message.ts)}
            onForward={() => onForward(message)}
            onSave={() => toggleSaveMessage(message)}
            onPin={() => onPin(message.ts)}
            onMarkUnread={onMarkUnread ? () => onMarkUnread(message.ts) : undefined}
            onCopy={handleCopy}
            onCopyLink={handleCopyLink}
            onEdit={() => setEditing(true)}
            onDelete={() => onDelete(message.ts)}
          />
        )}
      </article>
    </div>
  );
});
