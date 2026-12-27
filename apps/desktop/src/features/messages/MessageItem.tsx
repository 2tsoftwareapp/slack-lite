import { memo, useEffect, useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { extractDirectGifUrl, stripDirectGifUrl } from "@/lib/gifSearch";
import { resolveThreadFollowed, useThreadFollowStore } from "@/lib/threadFollowStore";
import { openProfileFromElement } from "@/lib/userProfileStore";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { SlackMessageText } from "./SlackMessageText";
import { MessageAttachments } from "./MessageAttachments";
import { BlockActionsBar } from "./BlockActionsBar";
import { MessageContextMenu } from "./MessageContextMenu";
import { MessageEditBox } from "./MessageEditBox";
import { MessageHoverToolbar } from "./MessageHoverToolbar";
import type { DateJumpTarget } from "./dateJump";
import { MessageDateDivider, MessageUnreadDivider, type DateJumpOption } from "./MessageDateDivider";
import { EditedBadgeTooltip, MessageOptimisticStatus, MessageThreadSummary } from "./MessageItemExtras";
import { MessageReactionsBar } from "./MessageReactionsBar";
import { parseQuickPoll } from "./quickPoll";
import { QuickPollCard } from "./QuickPollCard";
import { RemindMessageModal } from "./RemindMessageModal";
import { classifySystemEvent } from "./systemEvent";
import { SystemEventBanner } from "./SystemEventBanner";
import type { Message } from "@/types";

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
  message, compact, isOwn, ownUserId, focused = false, isUnreadStart = false, inThread = false,
  highlightTokens, dateDivider = null, dateOptions = [], onJumpToTs, onJumpToDate, onAddReaction,
  onOpenThread, onForward, onPin, onMarkUnread, onClearUnread, onEdit, onDelete,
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
  const followOverride = useThreadFollowStore((s) =>
    s.byWorkspace[message.workspaceId]?.[`${message.channelId}:${threadRootTs}`] ??
    s.getOverride(message.workspaceId, message.channelId, threadRootTs),
  );
  const toggleFollowThread = useThreadFollowStore((s) => s.toggleFollow);
  const isFollowingThread = resolveThreadFollowed(followOverride, isOwn);

  const displayName = message.userName || message.userId || "Unknown";
  const hasAttachments = message.files.length > 0 || message.attachments.length > 0;
  const fullTimestamp = `${formatSlackDate(message.ts)} at ${formatSlackTs(message.ts)}`;
  const isCompactMode = density === "compact";
  const isSending = message.optimisticStatus === "sending";
  const isFailed = message.optimisticStatus === "failed";
  const systemEventKind = !hasAttachments && message.replyCount === 0 && !editing ? classifySystemEvent(message.text) : null;
  const quickPoll = !hasAttachments && !editing && !systemEventKind ? parseQuickPoll(message.text) : null;
  const hasInlineGif = message.files.length === 0 && Boolean(extractDirectGifUrl(message.text));
  const displayText = hasInlineGif ? stripDirectGifUrl(message.text) : message.text;
  const standaloneGif = hasInlineGif && !editing && !systemEventKind && !quickPoll && displayText === "";
  const pollEmojis = quickPoll ? new Set<string>(quickPoll.options.map((o) => o.emojiName)) : null;
  const visibleReactions = pollEmojis ? message.reactions.filter((r) => !pollEmojis.has(r.name)) : message.reactions;

  const openProfile = (el: HTMLElement) => openProfileFromElement(message.workspaceId, message.userId, el, displayName, message.avatarUrl);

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
    copied, saved: isSaved, isFollowingThread,
    onReply: onOpenThread ? () => onOpenThread(threadRootTs) : () => {},
    onToggleFollowThread: () => toggleFollowThread(message.workspaceId, message.channelId, threadRootTs, isOwn),
    onRemind: () => setRemindOpen(true),
    onForward: onForward ? () => onForward(message) : () => {},
    onSave: () => toggleSaveMessage(message),
    onPin: onPin ? () => onPin(message.ts) : () => {},
    onMarkUnread: onMarkUnread ? () => onMarkUnread(message.ts) : undefined,
    onCopy: handleCopy, onCopyLink: handleCopyLink,
    onEdit: () => { if (onEdit) setEditing(true); },
    onDelete: () => { onDelete?.(message.ts); },
  };

  return (
    <div>
      {dateDivider && onJumpToTs && (
        <MessageDateDivider label={dateDivider} dateOptions={dateOptions} onJumpToTs={onJumpToTs} onJumpToDate={onJumpToDate} />
      )}
      {isUnreadStart && <MessageUnreadDivider onClear={onClearUnread} />}

      {systemEventKind ? (
        <SystemEventBanner message={message} kind={systemEventKind} highlightTokens={highlightTokens} />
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
        ) : (
          <button type="button" disabled={!message.userId} data-msg-avatar-btn={message.userId ?? undefined} onClick={(e) => { e.stopPropagation(); openProfile(e.currentTarget); }} className="mt-0.5 shrink-0 rounded-lg hover:opacity-90 disabled:cursor-default disabled:hover:opacity-100">
            {message.avatarUrl ? (
              <img src={message.avatarUrl} alt={displayName} loading="lazy" className="h-9 w-9 rounded-lg object-cover" />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">{initialsFrom(displayName)}</div>
            )}
          </button>
        )}

        <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
          {!isCompactMode && !compact && (
            <div className="flex items-baseline gap-2">
              <button type="button" disabled={!message.userId} data-msg-author-btn={message.userId ?? undefined} onClick={(e) => { e.stopPropagation(); openProfile(e.currentTarget); }} className="text-left text-[15px] font-bold leading-snug text-[var(--sl-text-primary)] hover:underline disabled:cursor-default disabled:no-underline">
                {displayName}
              </button>
              <time title={fullTimestamp} className="text-[12px] text-[var(--sl-text-muted)] hover:underline">{formatSlackTs(message.ts)}</time>
            </div>
          )}

          {editing && onEdit ? (
            <MessageEditBox
              initialText={message.text}
              onSave={(text) => onEdit(message.ts, text)}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div>
              {isCompactMode && (
                <button type="button" disabled={!message.userId} data-msg-author-btn={message.userId ?? undefined} onClick={(e) => { e.stopPropagation(); openProfile(e.currentTarget); }} className="mr-1.5 text-[14px] font-bold hover:underline disabled:cursor-default disabled:no-underline" style={{ color: isOwn ? "var(--sl-presence-warn)" : "var(--sl-link)" }}>
                  {displayName}
                </button>
              )}
              {quickPoll ? (
                <QuickPollCard poll={quickPoll} authorName={displayName} reactions={message.reactions} ownUserId={ownUserId} onVote={(emoji) => onAddReaction(message.ts, emoji)} />
              ) : standaloneGif ? null : (
                <div className={isCompactMode ? "inline" : undefined}>
                  <SlackMessageText text={displayText} hasAttachments={hasAttachments} highlightTokens={highlightTokens} />
                </div>
              )}
              {message.editedTs && <EditedBadgeTooltip editedTs={message.editedTs} />}
              {onDelete && <MessageOptimisticStatus message={message} onDelete={onDelete} />}
            </div>
          )}

          {message.blockActions && message.blockActions.length > 0 && (
            <BlockActionsBar workspaceId={message.workspaceId} channelId={message.channelId} messageTs={message.ts} actions={message.blockActions} />
          )}
          <MessageAttachments
            workspaceId={message.workspaceId} messageTs={message.ts} messageText={message.text}
            files={message.files} attachments={message.attachments} highlightTokens={highlightTokens}
          />
          <MessageReactionsBar reactions={visibleReactions} ownUserId={ownUserId} onReact={(name) => onAddReaction(message.ts, name)} />
          {!inThread && onOpenThread && (
            <MessageThreadSummary message={message} displayName={displayName} onOpenThread={onOpenThread} />
          )}
        </div>

        {!editing && !isSending && !isFailed && (
          <MessageHoverToolbar {...menuActions} onReact={(name) => onAddReaction(message.ts, name)} />
        )}
      </article>
      )}

      {contextPoint && (
        <MessageContextMenu {...menuActions} point={contextPoint} includeQuickActions onClose={() => setContextPoint(null)} />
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
