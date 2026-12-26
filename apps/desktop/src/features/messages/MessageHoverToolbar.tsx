import { useRef, useState } from "react";
import {
  Bookmark,
  Forward,
  MessageSquareText,
  MoreVertical,
  SmilePlus,
} from "lucide-react";
import { QUICK_REACTIONS } from "@/lib/slackEmoji";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { MessageContextMenu } from "./MessageContextMenu";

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
  const moreBtnRef = useRef<HTMLButtonElement>(null);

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

      <button
        ref={moreBtnRef}
        type="button"
        title="More actions"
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
