import { CloudOff, RefreshCw, X } from "lucide-react";
import { flushWorkspaceOutbox } from "@/app/useOutboxFlusher";
import { useOutboxStore } from "@/lib/outboxStore";
import { filterOutboxItems } from "./filterOutboxItems";

interface OutboxQueueBarProps {
  workspaceId: string;
  channelId: string;
  threadTs?: string;
}

export function OutboxQueueBar({ workspaceId, channelId, threadTs }: OutboxQueueBarProps) {
  const items = useOutboxStore((s) => s.items);
  const flushing = useOutboxStore((s) => s.flushing);
  const remove = useOutboxStore((s) => s.remove);

  const queued = filterOutboxItems(items, workspaceId, channelId, threadTs);
  if (queued.length === 0) return null;

  return (
    <div className="mx-5 mb-2 rounded-lg border border-[var(--sl-presence-warn)]/40 bg-[var(--sl-canvas-surface)] px-3 py-2 text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sl-presence-warn)]">
          <CloudOff className="h-3.5 w-3.5" />
          Queued offline ({queued.length}) · will auto-send on reconnect
        </span>
        <button
          type="button"
          disabled={flushing}
          onClick={() => void flushWorkspaceOutbox(workspaceId)}
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          <RefreshCw className={flushing ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
          Retry now
        </button>
      </div>
      <ul className="space-y-1">
        {queued.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-2 rounded bg-[var(--sl-canvas-bg)] px-2 py-1 text-[var(--sl-text-primary)]"
          >
            <span className="truncate">{item.text}</span>
            <button
              type="button"
              title="Discard queued message"
              onClick={() => void remove(item.id)}
              className="shrink-0 rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
