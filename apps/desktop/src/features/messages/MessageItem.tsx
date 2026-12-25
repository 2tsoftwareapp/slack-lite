import { useState, type KeyboardEvent } from "react";
import { MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { QUICK_REACTIONS, formatReactionLabel } from "@/lib/slackEmoji";
import { SlackMessageText } from "./SlackMessageText";
import { MessageAttachments } from "./MessageAttachments";
import type { Message } from "@/types";

interface MessageItemProps {
  message: Message;
  compact: boolean;
  isOwn: boolean;
  focused?: boolean;
  highlightTokens?: string[];
  dateDivider: string | null;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread: (threadTs: string) => void;
  onEdit: (ts: string, text: string) => Promise<boolean>;
  onDelete: (ts: string) => void;
}

export function MessageItem({
  message,
  compact,
  isOwn,
  focused = false,
  highlightTokens,
  dateDivider,
  onAddReaction,
  onOpenThread,
  onEdit,
  onDelete,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.text);
  const [savingEdit, setSavingEdit] = useState(false);

  const displayName = message.userName || message.userId || "Unknown";
  const hasAttachments = message.files.length > 0 || message.attachments.length > 0;

  const commitEdit = async () => {
    if (!editDraft.trim() || savingEdit) return;
    setSavingEdit(true);
    const ok = await onEdit(message.ts, editDraft);
    setSavingEdit(false);
    if (ok) setEditing(false);
  };

  const handleEditKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setEditing(false);
      setEditDraft(message.text);
    } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void commitEdit();
    }
  };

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
        data-ts={message.ts}
        className={
          (compact
            ? "group relative flex items-start gap-2.5 px-5 py-0.5 hover:bg-[var(--sl-canvas-hover)]"
            : "group relative mt-2 flex items-start gap-2.5 px-5 py-1.5 hover:bg-[var(--sl-canvas-hover)]") +
          (focused ? " sl-msg-focused" : "")
        }
      >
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

          {editing ? (
            <div className="mt-1 rounded-md border border-[var(--sl-composer-focus-border)] bg-[var(--sl-composer-bg)] p-2">
              <textarea
                rows={2}
                autoFocus
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                onKeyDown={handleEditKey}
                className="w-full resize-none bg-transparent text-xs text-[var(--sl-text-primary)] focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditDraft(message.text);
                  }}
                  className="rounded px-2.5 py-1 text-[11px] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingEdit || !editDraft.trim()}
                  onClick={() => void commitEdit()}
                  className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
                >
                  Save changes
                </button>
              </div>
            </div>
          ) : (
            <>
              <SlackMessageText
                text={message.text}
                hasAttachments={hasAttachments}
                highlightTokens={highlightTokens}
              />
              <MessageAttachments
                workspaceId={message.workspaceId}
                files={message.files}
                attachments={message.attachments}
              />
            </>
          )}

          {message.reactions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {message.reactions.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  title={`:${r.name}:`}
                  onClick={() => onAddReaction(message.ts, r.name)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 text-xs text-[var(--sl-badge-text)] transition-colors hover:border-[var(--sl-link)]"
                >
                  <span>{formatReactionLabel(r.name)}</span>
                  <span className="font-mono text-[11px]">{r.count}</span>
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

        {/* Floating Slack hover action bar with quick emoji reactions */}
        {!editing && (
          <div className="absolute -top-3.5 right-5 z-10 hidden items-center gap-0.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1 py-0.5 shadow-sm group-hover:flex">
            {QUICK_REACTIONS.slice(0, 4).map((item) => (
              <button
                key={item.name}
                type="button"
                title={`React :${item.name}:`}
                onClick={() => onAddReaction(message.ts, item.name)}
                className="rounded px-1.5 py-0.5 text-xs hover:bg-[var(--sl-canvas-elevated)]"
              >
                {item.emoji}
              </button>
            ))}
            <span className="mx-0.5 h-4 w-px bg-[var(--sl-canvas-border)]" />
            <button
              type="button"
              title="Reply in thread"
              onClick={() => onOpenThread(message.threadTs || message.ts)}
              className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
            </button>
            {isOwn && (
              <>
                <button
                  type="button"
                  title="Edit message"
                  onClick={() => {
                    setEditDraft(message.text);
                    setEditing(true);
                  }}
                  className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete message"
                  onClick={() => onDelete(message.ts)}
                  className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
