import { useRef, useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";

export interface DateJumpOption {
  label: string;
  ts: string;
}

interface MessageDateDividerProps {
  label: string;
  dateOptions: DateJumpOption[];
  onJumpToTs: (ts: string) => void;
}

export function MessageDateDivider({
  label,
  dateOptions,
  onJumpToTs,
}: MessageDateDividerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(open, () => setOpen(false), containerRef);

  return (
    <div className="relative my-4 flex items-center justify-center">
      <div className="absolute inset-x-0 h-px bg-[var(--sl-canvas-border)]" />
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-0.5 text-[12px] font-bold text-[var(--sl-text-primary)] shadow-xs transition-colors hover:bg-[var(--sl-canvas-hover)]"
        >
          <span>{label}</span>
          <ChevronDown className="h-3 w-3 text-[var(--sl-text-muted)]" />
        </button>

        {open && dateOptions.length > 0 && (
          <div className="absolute top-7 left-1/2 z-30 max-h-60 w-48 -translate-x-1/2 overflow-y-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 text-xs shadow-xl">
            <p className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
              <Calendar className="h-3 w-3" />
              Jump to date
            </p>
            {dateOptions.map((opt) => (
              <button
                key={opt.ts}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onJumpToTs(opt.ts);
                }}
                className="flex w-full items-center px-3 py-1.5 text-left text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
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
