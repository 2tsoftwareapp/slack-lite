import { useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Forward,
  Link2,
  MailOpen,
  MessageSquareText,
  MoreVertical,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { QUICK_REACTIONS } from "@/lib/slackEmoji";
import { EmojiPickerPopover } from "./EmojiPickerPopover";

interface MessageHoverToolbarProps {
  isOwn: boolean;
  copied: boolean;
  saved?: boolean;
  onReact: (name: string) => void;
  onReply: () => void;
  onForward: () => void;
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
  const moreRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(moreOpen, () => setMoreOpen(false), moreRef);

  return (
    <div
      className={`absolute -top-3.5 right-5 z-20 items-center gap-0.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1 py-0.5 shadow-md ${
        pickerOpen || moreOpen ? "flex" : "hidden group-hover:flex"
      }`}
    >
      {QUICK_REACTIONS.slice(0, 3).map((item) => (
        <button
          key={item.name}
          type="button"
          title={`React :${item.name}:`}
          onClick={() => onReact(item.name)}
          className="rounded-md px-1.5 py-1 text-xs hover:bg-[var(--sl-canvas-elevated)]"
        >
          {item.emoji}
        </button>
      ))}
      <span className="mx-0.5 h-4 w-px bg-[var(--sl-canvas-border)]" />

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

      <button
        type="button"
        title="Reply in thread"
        onClick={onReply}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
      >
        <MessageSquareText className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title="Forward message"
        onClick={onForward}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
      >
        <Forward className="h-3.5 w-3.5" />
      </button>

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

      <div ref={moreRef} className="relative">
        <button
          type="button"
          title="More actions"
          onClick={() => {
            setMoreOpen((v) => !v);
            setPickerOpen(false);
          }}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </button>

        {moreOpen && (
          <div className="absolute top-8 right-0 z-30 w-44 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 text-xs text-[var(--sl-text-primary)] shadow-xl">
            {onMarkUnread && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onMarkUnread();
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
              >
                <span className="flex items-center gap-2">
                  <MailOpen className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
                  Mark unread
                </span>
                <span className="text-[10px] text-[var(--sl-text-muted)]">⌥Click</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onPin();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
            >
              <Pin className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
              Pin to channel
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onCopy();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
              )}
              {copied ? "Copied text" : "Copy text"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onCopyLink();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
            >
              <Link2 className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
              Copy link
            </button>
            {isOwn && (
              <>
                <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMoreOpen(false);
                    onEdit();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
                  Edit message
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMoreOpen(false);
                    onDelete();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete message
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
