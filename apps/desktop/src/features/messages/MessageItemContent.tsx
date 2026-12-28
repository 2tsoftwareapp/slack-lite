import type { MouseEvent } from "react";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { extractDirectGifUrl, stripDirectGifUrl } from "@/lib/gifSearch";
import { openProfileFromElement } from "@/lib/userProfileStore";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import { BlockActionsBar } from "./BlockActionsBar";
import { MessageAttachments } from "./MessageAttachments";
import { MessageEditBox } from "./MessageEditBox";
import {
  EditedBadgeTooltip,
  MessageOptimisticStatus,
  MessageThreadSummary,
} from "./MessageItemExtras";
import { MessageReactionsBar } from "./MessageReactionsBar";
import { QuickPollCard } from "./QuickPollCard";
import { parseQuickPoll } from "./quickPoll";
import { SlackMessageText } from "./SlackMessageText";

interface MessageItemContentProps {
  message: Message;
  compact: boolean;
  isCompactMode: boolean;
  isOwn: boolean;
  ownUserId: string | null;
  inThread: boolean;
  editing: boolean;
  hasAttachments: boolean;
  highlightTokens?: string[];
  onCancelEdit: () => void;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread?: (threadTs: string) => void;
  onEdit?: (ts: string, text: string) => Promise<boolean>;
  onDelete?: (ts: string) => void;
}

export function MessageItemContent({
  message,
  compact,
  isCompactMode,
  isOwn,
  ownUserId,
  inThread,
  editing,
  hasAttachments,
  highlightTokens,
  onCancelEdit,
  onAddReaction,
  onOpenThread,
  onEdit,
  onDelete,
}: MessageItemContentProps) {
  const displayName = message.userName || message.userId || "Unknown";
  const clockFormat = useAppStore((s) => s.clockFormat);
  const timestamp = formatSlackTs(message.ts, clockFormat);
  const fullTimestamp = `${formatSlackDate(message.ts)} at ${timestamp}`;
  const quickPoll = !hasAttachments && !editing ? parseQuickPoll(message.text) : null;
  const hasInlineGif = message.files.length === 0 && Boolean(extractDirectGifUrl(message.text));
  const displayText = hasInlineGif ? stripDirectGifUrl(message.text) : message.text;
  const standaloneGif = hasInlineGif && !editing && !quickPoll && displayText === "";
  const pollEmojis = quickPoll ? new Set<string>(quickPoll.options.map((o) => o.emojiName)) : null;
  const visibleReactions = pollEmojis
    ? message.reactions.filter((r) => !pollEmojis.has(r.name))
    : message.reactions;

  const openProfile = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    openProfileFromElement(
      message.workspaceId,
      message.userId,
      event.currentTarget,
      displayName,
      message.avatarUrl,
    );
  };
  const react = (name: string) => onAddReaction(message.ts, name);

  return (
    <>
      {isCompactMode ? (
        <time
          title={fullTimestamp}
          className="w-11 shrink-0 pt-0.5 text-right font-mono text-[11px] text-[var(--sl-text-muted)]"
        >
          {timestamp}
        </time>
      ) : compact ? (
        <div className="flex w-9 shrink-0 items-center justify-end pt-1">
          <span
            title={fullTimestamp}
            className="hidden font-mono text-[10px] text-[var(--sl-text-muted)] group-hover:inline"
          >
            {timestamp}
          </span>
        </div>
      ) : (
        <button
          type="button"
          disabled={!message.userId}
          data-msg-avatar-btn={message.userId ?? undefined}
          onClick={openProfile}
          className="mt-0.5 shrink-0 rounded-lg hover:opacity-90 disabled:cursor-default disabled:hover:opacity-100"
        >
          {message.avatarUrl ? (
            <img
              src={message.avatarUrl}
              alt={displayName}
              loading="lazy"
              className="h-9 w-9 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
              {initialsFrom(displayName)}
            </div>
          )}
        </button>
      )}

      <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
        {!isCompactMode && !compact && (
          <div className="flex items-baseline gap-2">
            <button
              type="button"
              disabled={!message.userId}
              data-msg-author-btn={message.userId ?? undefined}
              onClick={openProfile}
              className="text-left text-[15px] font-bold leading-snug text-[var(--sl-text-primary)] hover:underline disabled:cursor-default disabled:no-underline"
            >
              {displayName}
            </button>
            <time
              title={fullTimestamp}
              className="text-[12px] text-[var(--sl-text-muted)] hover:underline"
            >
              {timestamp}
            </time>
          </div>
        )}

        {editing && onEdit ? (
          <MessageEditBox
            workspaceId={message.workspaceId}
            initialText={message.text}
            onSave={(text) => onEdit(message.ts, text)}
            onCancel={onCancelEdit}
          />
        ) : (
          <div>
            {isCompactMode && (
              <button
                type="button"
                disabled={!message.userId}
                data-msg-author-btn={message.userId ?? undefined}
                onClick={openProfile}
                className="mr-1.5 text-[14px] font-bold hover:underline disabled:cursor-default disabled:no-underline"
                style={{ color: isOwn ? "var(--sl-presence-warn)" : "var(--sl-link)" }}
              >
                {displayName}
              </button>
            )}
            {quickPoll ? (
              <QuickPollCard
                poll={quickPoll}
                authorName={displayName}
                reactions={message.reactions}
                ownUserId={ownUserId}
                onVote={react}
              />
            ) : standaloneGif ? null : (
              <div className={isCompactMode ? "inline" : undefined}>
                <SlackMessageText
                  text={displayText}
                  hasAttachments={hasAttachments}
                  highlightTokens={highlightTokens}
                />
              </div>
            )}
            {message.editedTs && <EditedBadgeTooltip editedTs={message.editedTs} />}
            {onDelete && <MessageOptimisticStatus message={message} onDelete={onDelete} />}
          </div>
        )}

        {message.blockActions && message.blockActions.length > 0 && (
          <BlockActionsBar
            workspaceId={message.workspaceId}
            channelId={message.channelId}
            messageTs={message.ts}
            actions={message.blockActions}
          />
        )}
        <MessageAttachments
          workspaceId={message.workspaceId}
          messageTs={message.ts}
          messageText={message.text}
          files={message.files}
          attachments={message.attachments}
          highlightTokens={highlightTokens}
        />
        <MessageReactionsBar reactions={visibleReactions} ownUserId={ownUserId} onReact={react} />
        {!inThread && onOpenThread && (
          <MessageThreadSummary
            message={message}
            displayName={displayName}
            onOpenThread={onOpenThread}
          />
        )}
      </div>
    </>
  );
}
