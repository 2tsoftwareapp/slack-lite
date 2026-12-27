import { Bookmark, Forward, MessageSquareText, MoreVertical, SmilePlus } from "lucide-react";
import { useRef, useState } from "react";
import { formatReactionLabel, resolveSlackEmoji, useFullEmojiReady } from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { MessageContextMenu } from "./MessageContextMenu";

interface MessageHoverToolbarProps {
  isOwn: boolean;
  copied: boolean;
  saved?: boolean;
  onReact: (name: string) => void;
  onReply?: () => void;
  onForward?: () => void;
  onSave?: () => void;
  onPin: () => void;
  onMarkUnread?: () => void;
  onCopy: () => void;
  onCopyLink: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function MessageHoverToolbar({
  isOwn,
  copied,
  saved = false,
  onReact,
  onReply,
  onForward,
  onSave,
  onPin,
  onMarkUnread,
  onCopy,
  onCopyLink,
  onEdit,
  onDelete,
}: MessageHoverToolbarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const pickerBtnRef = useRef<HTMLButtonElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const quickReactions = useAppStore((s) => s.quickReactions);
  const quickReactionsEnabled = useAppStore((s) => s.quickReactionsEnabled);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  const needsFullEmoji =
    quickReactionsEnabled &&
    quickReactions.some((name) => !customEmojis?.[name] && !resolveSlackEmoji(name));
  useFullEmojiReady(needsFullEmoji);

  const reactions =
    quickReactionsEnabled && quickReactions.length > 0
      ? quickReactions.map((name) => {
          const customUrl = customEmojis?.[name];
          return (
            <button
              key={name}
              type="button"
              data-quick-reaction={name}
              aria-label={`React :${name}:`}
              onClick={() => onReact(name)}
              className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 py-1 text-xs hover:bg-[var(--sl-canvas-elevated)]"
            >
              {customUrl ? (
                <img src={customUrl} alt={`:${name}:`} className="h-3.5 w-3.5 object-contain" />
              ) : (
                <span>{formatReactionLabel(name)}</span>
              )}
            </button>
          );
        })
      : null;

  return (
    <div
      data-message-hover-toolbar="true"
      className={`absolute -top-3.5 right-5 z-20 flex items-center gap-0.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1 py-0.5 shadow-md [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[var(--sl-link)] ${
        pickerOpen || moreOpen
          ? ""
          : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      }`}
    >
      {reactions}
      {reactions && <span className="mx-0.5 h-4 w-px bg-[var(--sl-canvas-border)]" />}

      <div className="relative">
        <button
          ref={pickerBtnRef}
          type="button"
          title="Add reaction"
          onClick={() => {
            setPickerOpen((v) => !v);
            setMoreOpen(false);
          }}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
        >
          <SmilePlus className="h-3.5 w-3.5" />
        </button>
        {pickerOpen && (
          <EmojiPickerPopover
            anchorRef={pickerBtnRef}
            onSelect={(name) => onReact(name)}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>

      {onReply && (
        <button
          type="button"
          title="Reply in thread"
          onClick={onReply}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
        </button>
      )}

      {onForward && (
        <button
          type="button"
          title="Forward message"
          onClick={onForward}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
        >
          <Forward className="h-3.5 w-3.5" />
        </button>
      )}

      {onSave && (
        <button
          type="button"
          title={saved ? "Remove from Saved" : "Save for later"}
          onClick={onSave}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-link)]"
        >
          <Bookmark className="h-3.5 w-3.5" fill={saved ? "currentColor" : "none"} />
        </button>
      )}

      <button
        ref={moreBtnRef}
        type="button"
        title="More actions"
        aria-expanded={moreOpen}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => {
          setMoreOpen((v) => !v);
          setPickerOpen(false);
        }}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
      >
        <MoreVertical className="h-3.5 w-3.5" />
      </button>

      {moreOpen && (
        <MessageContextMenu
          anchorRef={moreBtnRef}
          isOwn={isOwn}
          copied={copied}
          saved={saved}
          includeQuickActions
          quickReactions={reactions}
          onReply={onReply}
          onForward={onForward}
          onSave={onSave}
          onPin={onPin}
          onMarkUnread={onMarkUnread}
          onCopy={onCopy}
          onCopyLink={onCopyLink}
          onEdit={onEdit}
          onDelete={onDelete}
          onClose={() => setMoreOpen(false)}
        />
      )}
    </div>
  );
}
