import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useAnchoredPosition } from "@/hooks/useAnchoredPosition";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import type { DateJumpTarget } from "./dateJump";
import { JumpToDateMenu } from "./JumpToDateMenu";

export interface DateJumpOption {
  label: string;
  ts: string;
}

interface MessageDateDividerProps {
  label: string;
  dateOptions: DateJumpOption[];
  onJumpToTs: (ts: string) => void;
  onJumpToDate?: (target: DateJumpTarget) => void;
}

export function MessageDateDivider({
  label,
  dateOptions,
  onJumpToTs,
  onJumpToDate,
}: MessageDateDividerProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(open, () => setOpen(false), menuRef);
  const coords = useAnchoredPosition({
    anchorRef: open ? buttonRef : undefined,
    width: 264,
    height: 310,
    align: "left",
    position: "bottom",
  });

  const popover =
    open && coords ? (
      <div
        ref={menuRef}
        style={{ position: "fixed", top: coords.top, left: coords.left }}
        className="z-[110]"
      >
        <JumpToDateMenu
          onClose={() => setOpen(false)}
          onSelectTarget={(target) => {
            if (onJumpToDate) onJumpToDate(target);
            else if (dateOptions[0]) onJumpToTs(dateOptions[0].ts);
          }}
        />
      </div>
    ) : null;

  return (
    <div className="relative my-4 flex items-center justify-center">
      <div className="absolute inset-x-0 h-px bg-[var(--sl-canvas-border)]" />
      <button
        ref={buttonRef}
        type="button"
        data-date-divider-btn="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex items-center gap-1 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-0.5 text-[12px] font-bold text-[var(--sl-text-primary)] shadow-xs transition-colors hover:bg-[var(--sl-canvas-hover)]"
      >
        <span>{label}</span>
        <ChevronDown className="h-3 w-3 text-[var(--sl-text-muted)]" />
      </button>
      {popover && typeof document !== "undefined" ? createPortal(popover, document.body) : popover}
    </div>
  );
}

/** Red "New" divider line rendered above the first unread message in a channel. */
export function MessageUnreadDivider({ onClear }: { onClear?: () => void }) {
  return (
    <div data-unread-divider="true" className="group/unread my-1.5 flex items-center gap-2 px-5">
      <div className="h-px flex-1 bg-[var(--sl-presence-error)]" />
      <span className="rounded px-1 text-[11px] font-bold tracking-wide text-[var(--sl-presence-error)]">
        New
      </span>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--sl-text-muted)] opacity-60 transition-opacity hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] group-hover/unread:opacity-100"
        >
          Mark read
        </button>
      )}
    </div>
  );
}
