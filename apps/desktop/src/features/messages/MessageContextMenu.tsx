import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  BellOff,
  Bookmark,
  Check,
  Clock,
  Copy,
  Forward,
  Link2,
  MailOpen,
  MessageSquareText,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";

export interface MessageMenuActions {
  isOwn: boolean;
  copied: boolean;
  saved?: boolean;
  isFollowingThread?: boolean;
  onReply?: () => void;
  onToggleFollowThread?: () => void;
  onRemind?: () => void;
  onForward?: () => void;
  onSave?: () => void;
  onPin: () => void;
  onMarkUnread?: () => void;
  onCopy: () => void;
  onCopyLink: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

interface MessageContextMenuProps extends MessageMenuActions {
  /** Anchor button (from hover toolbar `⋮`) OR cursor coordinates (from right-click / Ctrl+click). */
  anchorRef?: RefObject<HTMLElement | null>;
  point?: { x: number; y: number } | null;
  includeQuickActions?: boolean;
  onClose: () => void;
}

/**
 * Portal-rendered message context menu that measures its real height and automatically
 * flips upward whenever opened near the bottom chat composer.
 */
export function MessageContextMenu({
  anchorRef,
  point,
  includeQuickActions = false,
  isOwn,
  copied,
  saved = false,
  isFollowingThread = false,
  onReply,
  onToggleFollowThread,
  onRemind,
  onForward,
  onSave,
  onPin,
  onMarkUnread,
  onCopy,
  onCopyLink,
  onEdit,
  onDelete,
  onClose,
}: MessageContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; flipped: boolean }>({
    top: point?.y ?? 0,
    left: point?.x ?? 0,
    flipped: false,
  });

  useDismissibleLayer(true, onClose, menuRef);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    let anchorX = point?.x ?? 0;
    let anchorBottom = point?.y ?? 0;
    let anchorTop = point?.y ?? 0;
    let alignRight = false;

    if (anchorRef?.current) {
      const a = anchorRef.current.getBoundingClientRect();
      anchorX = a.right;
      anchorBottom = a.bottom + 4;
      anchorTop = a.top - 4;
      alignRight = true;
    }

    const leftRaw = alignRight ? anchorX - rect.width : anchorX;
    const left = Math.max(margin, Math.min(leftRaw, vw - rect.width - margin));
    const shouldFlip = anchorBottom + rect.height + margin > vh;
    const top = shouldFlip
      ? Math.max(margin, anchorTop - rect.height)
      : Math.min(anchorBottom, vh - rect.height - margin);

    setPos({ top, left, flipped: shouldFlip });
  }, [anchorRef, point]);

  const run = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
    fn();
  };

  const itemCls =
    "flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]";

  const menu = (
    <div
      ref={menuRef}
      data-message-context-menu="true"
      data-flipped-up={pos.flipped ? "true" : "false"}
      style={{ position: "fixed", top: pos.top, left: pos.left }}
      onContextMenu={(e) => e.preventDefault()}
      className="z-[120] w-48 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] py-1 text-xs text-[var(--sl-text-primary)] shadow-2xl"
    >
      {includeQuickActions && onReply && (
        <button type="button" onClick={run(onReply)} className={itemCls}>
          <MessageSquareText className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          Reply in thread
        </button>
      )}
      {includeQuickActions && onForward && (
        <button type="button" onClick={run(onForward)} className={itemCls}>
          <Forward className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          Forward message
        </button>
      )}
      {includeQuickActions && onSave && (
        <button type="button" onClick={run(onSave)} className={itemCls}>
          <Bookmark
            className="h-3.5 w-3.5 text-[var(--sl-text-muted)]"
            fill={saved ? "currentColor" : "none"}
          />
          {saved ? "Remove from Saved" : "Save for later"}
        </button>
      )}
      {includeQuickActions && <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />}
      {onToggleFollowThread && (
        <button type="button" onClick={run(onToggleFollowThread)} className={itemCls}>
          {isFollowingThread ? (
            <BellOff className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          ) : (
            <Bell className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          )}
          {isFollowingThread ? "Unfollow thread" : "Follow thread"}
        </button>
      )}
      {onRemind && (
        <button type="button" data-menu-remind="true" onClick={run(onRemind)} className={itemCls}>
          <Clock className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          Remind me about this
        </button>
      )}
      {onMarkUnread && (
        <button
          type="button"
          onClick={run(onMarkUnread)}
          className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
        >
          <span className="flex items-center gap-2">
            <MailOpen className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            Mark unread
          </span>
          <span className="text-[10px] text-[var(--sl-text-muted)]">⌥Click</span>
        </button>
      )}
      <button type="button" onClick={run(onPin)} className={itemCls}>
        <Pin className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        Pin to channel
      </button>
      <button type="button" onClick={run(onCopy)} className={itemCls}>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        )}
        {copied ? "Copied text" : "Copy text"}
      </button>
      <button type="button" onClick={run(onCopyLink)} className={itemCls}>
        <Link2 className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        Copy link
      </button>
      {isOwn && (
        <>
          <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
          <button type="button" onClick={run(onEdit)} className={itemCls}>
            <Pencil className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            Edit message
          </button>
          <button
            type="button"
            onClick={run(onDelete)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete message
          </button>
        </>
      )}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(menu, document.body) : menu;
}
