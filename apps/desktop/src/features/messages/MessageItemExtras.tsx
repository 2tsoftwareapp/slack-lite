import { ChevronRight } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";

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
