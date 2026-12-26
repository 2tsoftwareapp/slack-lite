import { useState } from "react";
import { Calendar, ChevronRight } from "lucide-react";
import { CalendarDatePicker } from "./CalendarDatePicker";
import { buildDateJumpPresets, type DateJumpTarget } from "./dateJump";

interface JumpToDateMenuProps {
  onSelectTarget: (target: DateJumpTarget) => void;
  onClose: () => void;
}

/** Official Slack-style "Jump to..." dropdown with quick presets and inline calendar picker. */
export function JumpToDateMenu({ onSelectTarget, onClose }: JumpToDateMenuProps) {
  const presets = buildDateJumpPresets();
  const [calendarOpen, setCalendarOpen] = useState(false);

  return (
    <div
      data-jump-to-date-menu="true"
      className="rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl"
    >
      {calendarOpen ? (
        <CalendarDatePicker
          onBack={() => setCalendarOpen(false)}
          onSelectToday={() => {
            onClose();
            onSelectTarget({ kind: "latest" });
          }}
          onSelectUnixSecs={(unixSecs) => {
            onClose();
            onSelectTarget({ kind: "timestamp", unixSecs });
          }}
        />
      ) : (
        <div className="w-56 py-1.5 text-xs">
          <p className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
            <Calendar className="h-3 w-3" />
            Jump to...
          </p>

          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-jump-preset={preset.id}
              onClick={() => {
                onClose();
                onSelectTarget(preset.target);
              }}
              className="flex w-full items-center px-3 py-1.5 text-left text-[var(--sl-text-secondary)] hover:bg-[var(--sl-link)] hover:text-white"
            >
              {preset.label}
            </button>
          ))}

          <div className="my-1.5 h-px bg-[var(--sl-canvas-border)]" />

          <button
            type="button"
            data-open-calendar-btn="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setCalendarOpen(true);
            }}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5" />
              Jump to a specific date
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-70" />
          </button>
        </div>
      )}
    </div>
  );
}
