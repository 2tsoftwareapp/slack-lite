import { useRef, useState } from "react";
import { Clock } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";

interface ScheduleSendPopoverProps {
  onSchedule: (postAtSecs: number) => void;
  onClose: () => void;
}

export function ScheduleSendPopover({ onSchedule, onClose }: ScheduleSendPopoverProps) {
  const [customTime, setCustomTime] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);

  const nowSecs = Math.floor(Date.now() / 1000);
  const tomorrow9am = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return Math.floor(d.getTime() / 1000);
  })();

  const presets = [
    { label: "In 30 minutes", ts: nowSecs + 30 * 60 },
    { label: "In 1 hour", ts: nowSecs + 60 * 60 },
    { label: "In 3 hours", ts: nowSecs + 3 * 60 * 60 },
    { label: "Tomorrow at 9:00 AM", ts: tomorrow9am },
  ];

  const handleCustomSubmit = () => {
    if (!customTime) return;
    const ms = new Date(customTime).getTime();
    if (!Number.isFinite(ms) || ms <= Date.now()) return;
    onSchedule(Math.floor(ms / 1000));
    onClose();
  };

  return (
    <div
      ref={containerRef}
      className="absolute right-0 bottom-10 z-50 w-64 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2.5 text-xs shadow-xl"
    >
      <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--sl-text-primary)]">
        <Clock className="h-3.5 w-3.5 text-[var(--sl-link)]" />
        Schedule message
      </p>
      <div className="space-y-0.5">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              onSchedule(p.ts);
              onClose();
            }}
            className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <span>{p.label}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 border-t border-[var(--sl-canvas-border)] pt-2">
        <input
          type="datetime-local"
          value={customTime}
          onChange={(e) => setCustomTime(e.target.value)}
          className="mb-1.5 w-full rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 text-[11px] text-[var(--sl-text-primary)]"
        />
        <button
          type="button"
          disabled={!customTime}
          onClick={handleCustomSubmit}
          className="w-full rounded bg-[var(--sl-accent)] py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] disabled:opacity-40"
        >
          Schedule custom time
        </button>
      </div>
    </div>
  );
}
