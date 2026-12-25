import { Bookmark, Check, Copy, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { QUICK_REACTIONS } from "@/lib/slackEmoji";

interface MessageHoverToolbarProps {
  isOwn: boolean;
  copied: boolean;
  saved?: boolean;
  onReact: (name: string) => void;
  onReply: () => void;
  onSave?: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function MessageHoverToolbar({
  isOwn,
  copied,
  saved = false,
  onReact,
  onReply,
  onSave,
  onCopy,
  onEdit,
  onDelete,
}: MessageHoverToolbarProps) {
  return (
    <div className="absolute -top-3.5 right-5 z-10 hidden items-center gap-0.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1 py-0.5 shadow-md group-hover:flex">
      {QUICK_REACTIONS.slice(0, 4).map((item) => (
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
      <button
        type="button"
        title="Reply in thread"
        onClick={onReply}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
      >
        <MessageSquareText className="h-3.5 w-3.5" />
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
        type="button"
        title={copied ? "Copied!" : "Copy message text"}
        onClick={onCopy}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
      {isOwn && (
        <>
          <button
            type="button"
            title="Edit message"
            onClick={onEdit}
            className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete message"
            onClick={onDelete}
            className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
