import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, History } from "lucide-react";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { useAnchoredPosition } from "@/hooks/useAnchoredPosition";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import { formatRelativeEditTime } from "./systemEvent";

/** Interactive `(edited)` badge showing formatted edit date, time, and relative age on hover/focus. */
export function EditedBadgeTooltip({ editedTs }: { editedTs: string }) {
  const [open, setOpen] = useState(false);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const full = `${formatSlackDate(editedTs)} at ${formatSlackTs(editedTs)}`;
  const rel = formatRelativeEditTime(editedTs);
  const coords = useAnchoredPosition({
    anchorRef: open ? badgeRef : undefined,
    width: 240,
    height: 30,
    align: "left",
    position: "top",
  });

  const tooltip =
    open && coords ? (
      <span
        role="tooltip"
        data-edited-tooltip="true"
        style={{ position: "fixed", top: coords.top, left: coords.left }}
        className="pointer-events-none z-[120] whitespace-nowrap rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--sl-text-primary)] shadow-xl"
      >
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3 w-3 text-[var(--sl-link)]" />
          <span>Edited {full}</span>
          {rel && <span className="text-[var(--sl-text-muted)]">· {rel}</span>}
        </span>
      </span>
    ) : null;

  return (
    <span
      ref={badgeRef}
      data-edited-badge="true"
      tabIndex={0}
      title={`Edited ${full}${rel ? ` (${rel})` : ""}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      className="relative ml-1 inline-flex cursor-help items-center text-[11px] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-secondary)] hover:underline"
    >
      (edited)
      {tooltip && typeof document !== "undefined" ? createPortal(tooltip, document.body) : tooltip}
    </span>
  );
}

export function MessageOptimisticStatus({
  message,
  onDelete,
}: {
  message: Message;
  onDelete: (ts: string) => void;
}) {
  if (message.optimisticStatus === "sending") {
    return <span className="ml-1.5 text-[11px] text-[var(--sl-text-muted)]">Sending…</span>;
  }
  if (message.optimisticStatus !== "failed") return null;

  return (
    <span className="mt-1 inline-flex items-center gap-2 text-[11px] text-[var(--sl-danger-text)]">
      <span>Failed to send</span>
      <button
        type="button"
        onClick={() => {
          onDelete(message.ts);
          void useAppStore.getState().sendMessage(message.text, message.threadTs ?? undefined);
        }}
        className="font-semibold underline hover:opacity-80"
      >
        Retry
      </button>
      <button
        type="button"
        onClick={() => onDelete(message.ts)}
        className="underline hover:opacity-80"
      >
        Dismiss
      </button>
    </span>
  );
}

export function MessageThreadSummary({
  message,
  displayName,
  onOpenThread,
}: {
  message: Message;
  displayName: string;
  onOpenThread: (threadTs: string) => void;
}) {
  if (message.replyCount <= 0) return null;

  return (
    <button
      type="button"
      onClick={() => onOpenThread(message.threadTs || message.ts)}
      className="group/thread mt-1.5 inline-flex max-w-md items-center gap-2 rounded-md border border-transparent px-2 py-1 text-xs transition-colors hover:border-[var(--sl-canvas-border)] hover:bg-[var(--sl-canvas-bg)]"
    >
      <span className="flex -space-x-1">
        {message.avatarUrl ? (
          <img
            src={message.avatarUrl}
            alt=""
            className="h-5 w-5 rounded border border-[var(--sl-canvas-bg)] object-cover"
          />
        ) : (
          <span className="flex h-5 w-5 items-center justify-center rounded border border-[var(--sl-canvas-bg)] bg-[var(--sl-badge-bg)] text-[9px] font-bold text-[var(--sl-text-primary)]">
            {initialsFrom(displayName)}
          </span>
        )}
      </span>
      <span className="font-bold text-[var(--sl-link)]">
        {message.replyCount} {message.replyCount === 1 ? "reply" : "replies"}
      </span>
      <span className="text-[11px] text-[var(--sl-text-muted)]">View thread</span>
      <ChevronRight className="ml-auto h-3.5 w-3.5 text-[var(--sl-text-muted)] opacity-60 group-hover/thread:opacity-100" />
    </button>
  );
}
