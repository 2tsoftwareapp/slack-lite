import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildCalendarGrid } from "./dateJump";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

interface CalendarDatePickerProps {
  onSelectUnixSecs: (unixSecs: number) => void;
  onSelectToday: () => void;
  onBack: () => void;
}

/** Slack-style inline dark/light monthly calendar grid for 1-click date jumping. */
export function CalendarDatePicker({
  onSelectUnixSecs,
  onSelectToday,
  onBack,
}: CalendarDatePickerProps) {
  const now = useMemo(() => new Date(), []);
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });

  const cells = useMemo(
    () => buildCalendarGrid(view.year, view.month, now),
    [view.year, view.month, now],
  );

  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const isCurrentMonth =
    view.year > now.getFullYear() ||
    (view.year === now.getFullYear() && view.month >= now.getMonth());

  const stepMonth = (delta: number) => {
    setView((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  return (
    <div data-calendar-picker="true" className="w-[264px] p-2.5 text-xs select-none">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onBack();
          }}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <ChevronLeft className="h-3 w-3" />
          Back
        </button>
        <button
          type="button"
          onClick={onSelectToday}
          className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Today
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between px-0.5">
        <button
          type="button"
          title="Previous month"
          onClick={() => stepMonth(-1)}
          className="rounded-md p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-[12px] font-bold text-[var(--sl-text-primary)]">{monthLabel}</span>
        <button
          type="button"
          title="Next month"
          disabled={isCurrentMonth}
          onClick={() => stepMonth(1)}
          className="rounded-md p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-30"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-[var(--sl-text-muted)]">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell) => (
          <button
            key={cell.key}
            type="button"
            data-calendar-day={cell.key}
            disabled={cell.isFuture}
            onClick={() => onSelectUnixSecs(cell.unixSecs)}
            className={`flex h-7 w-full items-center justify-center rounded-md text-[11px] transition-colors ${
              cell.isToday
                ? "bg-[var(--sl-link)] font-bold text-white hover:opacity-90"
                : cell.isFuture
                  ? "cursor-not-allowed text-[var(--sl-text-muted)]/30"
                  : cell.inMonth
                    ? "font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                    : "text-[var(--sl-text-muted)]/55 hover:bg-[var(--sl-canvas-hover)]"
            }`}
          >
            {cell.day}
          </button>
        ))}
      </div>
    </div>
  );
}
