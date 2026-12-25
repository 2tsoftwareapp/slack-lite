import { useState, type KeyboardEvent } from "react";
import { ChevronRight, MessageSquareText } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { formatReactionLabel } from "@/lib/slackEmoji";
import { SlackMessageText } from "./SlackMessageText";
import { MessageAttachments } from "./MessageAttachments";
import { MessageHoverToolbar } from "./MessageHoverToolbar";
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
  const [copied, setCopied] = useState(false);
  const isSaved = useAppStore((s) =>
    (s.savedByWorkspace[message.workspaceId] ?? []).some(
      (m) => m.channelId === message.channelId && m.ts === message.ts,
    ),
  );
  const toggleSaveMessage = useAppStore((s) => s.toggleSaveMessage);

  const displayName = message.userName || message.userId || "Unknown";
  const hasAttachments = message.files.length > 0 || message.attachments.length > 0;
  const fullTimestamp = `${formatSlackDate(message.ts)} at ${formatSlackTs(message.ts)}`;

  const commitEdit = async () => {
    if (!editDraft.trim() || savingEdit) return;
    setSavingEdit(true);
    const ok = await onEdit(message.ts, editDraft);
    setSavingEdit(false);
    if (ok) setEditing(false);
  };

  const handleCopy = () => {
    void navigator.clipboard?.writeText(message.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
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
          <span className="relative rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-0.5 text-[12px] font-bold text-[var(--sl-text-primary)] shadow-xs">
            {dateDivider}
          </span>
        </div>
      )}

      <article
        data-ts={message.ts}
        className={
          (compact
            ? "group relative flex items-start gap-2.5 px-5 py-0.5 hover:bg-[var(--sl-canvas-hover)]"
            : "group relative mt-1.5 flex items-start gap-2.5 px-5 py-1.5 hover:bg-[var(--sl-canvas-hover)]") +
          (focused ? " sl-msg-focused" : "")
        }
      >
        {compact ? (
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
          {!compact && (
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
            <div className="mt-1 rounded-lg border border-[var(--sl-composer-focus-border)] bg-[var(--sl-composer-bg)] p-2.5">
              <textarea
                rows={2}
                autoFocus
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                onKeyDown={handleEditKey}
                className="w-full resize-none bg-transparent text-[13px] text-[var(--sl-text-primary)] focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditDraft(message.text);
                  }}
                  className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingEdit || !editDraft.trim()}
                  onClick={() => void commitEdit()}
                  className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
                >
                  Save Changes
                </button>
              </div>
            </div>
          ) : (
            <div>
              <SlackMessageText
                text={message.text}
                hasAttachments={hasAttachments}
                highlightTokens={highlightTokens}
              />
              {message.editedTs && (
                <span className="text-[11px] text-[var(--sl-text-muted)]">(edited)</span>
              )}
              <MessageAttachments
                workspaceId={message.workspaceId}
                files={message.files}
                attachments={message.attachments}
                highlightTokens={highlightTokens}
              />
            </div>
          )}

          {message.reactions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {message.reactions.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  title={`:${r.name}: (click to toggle)`}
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
              className="group/thread mt-1.5 inline-flex max-w-md items-center gap-2 rounded-md border border-transparent px-2 py-1 text-xs transition-colors hover:border-[var(--sl-canvas-border)] hover:bg-[var(--sl-canvas-bg)]"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-[var(--sl-link)]" />
              <span className="font-bold text-[var(--sl-link)]">
                {message.replyCount} {message.replyCount === 1 ? "reply" : "replies"}
              </span>
              <span className="hidden text-[11px] text-[var(--sl-text-muted)] group-hover/thread:inline">
                View thread
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-[var(--sl-text-muted)] opacity-0 group-hover/thread:opacity-100" />
            </button>
          )}
        </div>

        {/* Floating Slack hover action toolbar */}
        {!editing && (
          <MessageHoverToolbar
            isOwn={isOwn}
            copied={copied}
            saved={isSaved}
            onReact={(name) => onAddReaction(message.ts, name)}
            onReply={() => onOpenThread(message.threadTs || message.ts)}
            onSave={() => toggleSaveMessage(message)}
            onCopy={handleCopy}
            onEdit={() => {
              setEditDraft(message.text);
              setEditing(true);
            }}
            onDelete={() => onDelete(message.ts)}
          />
        )}
      </article>
    </div>
  );
}
