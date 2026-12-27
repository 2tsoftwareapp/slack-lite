import { memo, useEffect, useState } from "react";
import { resolveThreadFollowed, useThreadFollowStore } from "@/lib/threadFollowStore";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import type { DateJumpTarget } from "./dateJump";
import { MessageContextMenu } from "./MessageContextMenu";
import {
  type DateJumpOption,
  MessageDateDivider,
  MessageUnreadDivider,
} from "./MessageDateDivider";
import { MessageHoverToolbar } from "./MessageHoverToolbar";
import { MessageItemContent } from "./MessageItemContent";
import { RemindMessageModal } from "./RemindMessageModal";
import { SystemEventBanner } from "./SystemEventBanner";
import { classifySystemEvent } from "./systemEvent";

interface MessageItemProps {
  message: Message;
  compact: boolean;
  isOwn: boolean;
  ownUserId: string | null;
  focused?: boolean;
  isUnreadStart?: boolean;
  inThread?: boolean;
  highlightTokens?: string[];
  dateDivider?: string | null;
  dateOptions?: DateJumpOption[];
  onJumpToTs?: (ts: string) => void;
  onJumpToDate?: (target: DateJumpTarget) => void;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread?: (threadTs: string) => void;
  onForward?: (message: Message) => void;
  onPin?: (ts: string) => void;
  onMarkUnread?: (ts: string) => void;
  onClearUnread?: () => void;
  onEdit?: (ts: string, text: string) => Promise<boolean>;
  onDelete?: (ts: string) => void;
}

export const MessageItem = memo(function MessageItem({
  message,
  compact,
  isOwn,
  ownUserId,
  focused = false,
  isUnreadStart = false,
  inThread = false,
  highlightTokens,
  dateDivider = null,
  dateOptions = [],
  onJumpToTs,
  onJumpToDate,
  onAddReaction,
  onOpenThread,
  onForward,
  onPin,
  onMarkUnread,
  onClearUnread,
  onEdit,
  onDelete,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const editRequestTs = useAppStore((s) => s.editMessageRequestTs);
  const requestEditMessage = useAppStore((s) => s.requestEditMessage);

  useEffect(() => {
    if (editRequestTs === message.ts && isOwn && onEdit) {
      setEditing(true);
      requestEditMessage(null);
    }
  }, [editRequestTs, message.ts, isOwn, onEdit, requestEditMessage]);
  const [copied, setCopied] = useState(false);
  const [remindOpen, setRemindOpen] = useState(false);
  const [contextPoint, setContextPoint] = useState<{ x: number; y: number } | null>(null);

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
  const threadRootTs = message.threadTs || message.ts;
  const followOverride = useThreadFollowStore(
    (s) =>
      s.byWorkspace[message.workspaceId]?.[`${message.channelId}:${threadRootTs}`] ??
      s.getOverride(message.workspaceId, message.channelId, threadRootTs),
  );
  const toggleFollowThread = useThreadFollowStore((s) => s.toggleFollow);
  const isFollowingThread = resolveThreadFollowed(followOverride, isOwn);

  const hasAttachments = message.files.length > 0 || message.attachments.length > 0;
  const isCompactMode = density === "compact";
  const isSending = message.optimisticStatus === "sending";
  const isFailed = message.optimisticStatus === "failed";
  const systemEventKind =
    !hasAttachments && message.replyCount === 0 && !editing
      ? classifySystemEvent(message.text)
      : null;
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

  const menuActions = {
    isOwn: Boolean(isOwn && (onEdit || onDelete)),
    copied,
    saved: isSaved,
    isFollowingThread,
    onReply: onOpenThread ? () => onOpenThread(threadRootTs) : () => {},
    onToggleFollowThread: () =>
      toggleFollowThread(message.workspaceId, message.channelId, threadRootTs, isOwn),
    onRemind: () => setRemindOpen(true),
    onForward: onForward ? () => onForward(message) : () => {},
    onSave: () => toggleSaveMessage(message),
    onPin: onPin ? () => onPin(message.ts) : () => {},
    onMarkUnread: onMarkUnread ? () => onMarkUnread(message.ts) : undefined,
    onCopy: handleCopy,
    onCopyLink: handleCopyLink,
    onEdit: () => {
      if (onEdit) setEditing(true);
    },
    onDelete: () => {
      onDelete?.(message.ts);
    },
  };

  return (
    <div>
      {dateDivider && onJumpToTs && (
        <MessageDateDivider
          label={dateDivider}
          dateOptions={dateOptions}
          onJumpToTs={onJumpToTs}
          onJumpToDate={onJumpToDate}
        />
      )}
      {isUnreadStart && <MessageUnreadDivider onClear={onClearUnread} />}

      {systemEventKind ? (
        <SystemEventBanner
          message={message}
          kind={systemEventKind}
          highlightTokens={highlightTokens}
        />
      ) : (
        <article
          data-ts={message.ts}
          data-optimistic-status={message.optimisticStatus}
          onContextMenu={(e) => {
            if (editing || isSending || isFailed) return;
            e.preventDefault();
            e.stopPropagation();
            setContextPoint({ x: e.clientX, y: e.clientY });
          }}
          onClick={(e) => {
            if (e.ctrlKey || e.button !== 0) return;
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
          <MessageItemContent
            message={message}
            compact={compact}
            isCompactMode={isCompactMode}
            isOwn={isOwn}
            ownUserId={ownUserId}
            inThread={inThread}
            editing={editing}
            hasAttachments={hasAttachments}
            highlightTokens={highlightTokens}
            onCancelEdit={() => setEditing(false)}
            onAddReaction={onAddReaction}
            onOpenThread={onOpenThread}
            onEdit={onEdit}
            onDelete={onDelete}
          />

          {!editing && !isSending && !isFailed && (
            <MessageHoverToolbar
              {...menuActions}
              onReact={(name) => onAddReaction(message.ts, name)}
            />
          )}
        </article>
      )}

      {contextPoint && (
        <MessageContextMenu
          {...menuActions}
          point={contextPoint}
          includeQuickActions
          onClose={() => setContextPoint(null)}
        />
      )}
      {remindOpen && (
        <RemindMessageModal
          workspaceId={message.workspaceId}
          initialText={message.text.slice(0, 140)}
          onClose={() => setRemindOpen(false)}
        />
      )}
    </div>
  );
});
