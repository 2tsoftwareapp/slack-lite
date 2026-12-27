import { Archive, CheckCircle2, Clock, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { SlackMessageText } from "@/features/messages/SlackMessageText";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { formatLaterDueDate, LATER_DUE_PRESETS } from "@/lib/laterStore";
import type { Conversation, SavedLaterItem, SavedLaterState } from "@/types";

interface LaterItemCardProps {
  item: SavedLaterItem;
  conversation?: Conversation;
  onSetState: (state: SavedLaterState) => void;
  onSetDueDate: (dateDue: number | null) => void;
  onRemove: () => void;
  onJump: () => void;
}

export function LaterItemCard({
  item,
  conversation,
  onSetState,
  onSetDueDate,
  onRemove,
  onJump,
}: LaterItemCardProps) {
  const [dueMenuOpen, setDueMenuOpen] = useState(false);
  const dueMenuRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(dueMenuOpen, () => setDueMenuOpen(false), dueMenuRef);

  const msg = item.message;
  const dueInfo = item.dateDue ? formatLaterDueDate(item.dateDue) : null;
  const isCompleted = item.state === "completed";
  const isArchived = item.state === "archived";

  return (
    <article
      data-later-item={`${item.channelId}:${item.ts}`}
      data-later-state={item.state}
      className="rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 transition-colors hover:border-[var(--sl-link)]/60"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-bold text-[var(--sl-text-primary)]">
            {msg?.userName || msg?.userId || "Saved message"}
          </span>
          {conversation && (
            <span className="truncate text-[var(--sl-text-muted)]">
              in {formatConversationName(conversation)}
            </span>
          )}
          {dueInfo && (
            <span
              data-later-due-badge="true"
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                dueInfo.overdue && !isCompleted
                  ? "bg-[var(--sl-danger-bg)] text-[var(--sl-danger-text)]"
                  : "bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)]"
              }`}
            >
              <Clock className="h-2.5 w-2.5" />
              {dueInfo.label}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span className="mr-1 font-mono text-[11px] text-[var(--sl-text-muted)]">
            {formatSlackDate(item.ts)} {formatSlackTs(item.ts)}
          </span>

          <button
            type="button"
            data-later-complete="true"
            title={isCompleted ? "Move back to In Progress" : "Mark complete"}
            onClick={() => onSetState(isCompleted ? "in_progress" : "completed")}
            className={`rounded p-1 transition-colors ${
              isCompleted
                ? "text-[var(--sl-presence-online)] hover:bg-[var(--sl-canvas-hover)]"
                : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-presence-online)]"
            }`}
          >
            {isCompleted ? (
              <RotateCcw className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
          </button>

          <div ref={dueMenuRef} className="relative">
            <button
              type="button"
              data-later-due-btn="true"
              title="Set due date"
              onClick={() => setDueMenuOpen((v) => !v)}
              className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Clock className="h-3.5 w-3.5" />
            </button>
            {dueMenuOpen && (
              <div className="absolute right-0 top-7 z-40 w-48 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] py-1 text-xs shadow-2xl">
                {LATER_DUE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-later-due-preset={preset.id}
                    onClick={() => {
                      setDueMenuOpen(false);
                      onSetDueDate(preset.computeUnixSecs());
                    }}
                    className="flex w-full items-center px-3 py-1.5 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    {preset.label}
                  </button>
                ))}
                {item.dateDue && (
                  <>
                    <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
                    <button
                      type="button"
                      onClick={() => {
                        setDueMenuOpen(false);
                        onSetDueDate(null);
                      }}
                      className="flex w-full items-center px-3 py-1.5 text-left text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
                    >
                      Clear due date
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            data-later-archive="true"
            title={isArchived ? "Move to In Progress" : "Archive"}
            onClick={() => onSetState(isArchived ? "in_progress" : "archived")}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <Archive className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Remove from Later"
            onClick={onRemove}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className={`line-clamp-4 ${isCompleted ? "opacity-70" : ""}`}>
        {msg ? (
          <SlackMessageText text={msg.text} />
        ) : (
          <span className="text-xs italic text-[var(--sl-text-muted)]">
            Saved item ({item.channelId} · {item.ts})
          </span>
        )}
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onJump}
          className="text-xs font-medium text-[var(--sl-link)] hover:underline"
        >
          Jump to message →
        </button>
      </div>
    </article>
  );
}
