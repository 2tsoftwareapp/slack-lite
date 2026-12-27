import { Clock, Laptop, Minus, Plus, RotateCcw, ZoomIn } from "lucide-react";
import { formatSlackTs } from "@/components/ui";
import { useAppStore } from "@/stores/useAppStore";
import { UI_ZOOM_DEFAULT, UI_ZOOM_MAX, UI_ZOOM_MIN, UI_ZOOM_STEP } from "@/theme";
import { CustomSidebarThemeForm } from "./CustomSidebarThemeForm";

const SAMPLE_TS = String(new Date(2026, 0, 1, 15, 45).getTime() / 1000);

export function DisplayControlsCard() {
  const {
    themeSyncMode,
    uiZoom,
    clockFormat,
    setThemeSyncMode,
    stepUiZoom,
    resetUiZoom,
    setClockFormat,
  } = useAppStore();

  return (
    <section
      data-display-controls="true"
      className="space-y-4 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div>
        <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
          Theme &amp; display controls
        </h2>
        <p className="text-xs text-[var(--sl-text-muted)]">
          OS Light/Dark sync, UI zoom, clock format, and custom Slack sidebar hex themes
        </p>
      </div>

      {/* Auto OS Light/Dark sync */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-2.5">
        <div className="flex items-start gap-2.5">
          <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">
              Auto OS Light/Dark sync
            </p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Automatically switch between light and dark presets when OS appearance changes
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-0.5 text-xs">
          {(
            [
              ["manual", "Manual"],
              ["system", "Auto OS"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={themeSyncMode === mode}
              onClick={() => setThemeSyncMode(mode)}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                themeSyncMode === mode
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* UI Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-2.5">
        <div className="flex items-start gap-2.5">
          <ZoomIn className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">UI zoom</p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Scale interface size ({UI_ZOOM_MIN}%–{UI_ZOOM_MAX}%) · shortcuts ⌘+ / ⌘- / ⌘0
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={uiZoom <= UI_ZOOM_MIN}
            onClick={() => stepUiZoom(-UI_ZOOM_STEP)}
            className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-1.5 text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-12 text-center font-mono text-xs font-semibold tabular-nums text-[var(--sl-text-primary)]">
            {uiZoom}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={uiZoom >= UI_ZOOM_MAX}
            onClick={() => stepUiZoom(UI_ZOOM_STEP)}
            className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-1.5 text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {uiZoom !== UI_ZOOM_DEFAULT && (
            <button
              type="button"
              onClick={resetUiZoom}
              className="ml-1 inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 12h / 24h Clock Format */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-2.5">
        <div className="flex items-start gap-2.5">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">Clock format</p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Message timestamp display · preview: {formatSlackTs(SAMPLE_TS, clockFormat)}
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-0.5 text-xs">
          {(
            [
              ["12h", "12-hour"],
              ["24h", "24-hour"],
            ] as const
          ).map(([fmt, label]) => (
            <button
              key={fmt}
              type="button"
              aria-pressed={clockFormat === fmt}
              onClick={() => setClockFormat(fmt)}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                clockFormat === fmt
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <CustomSidebarThemeForm />
    </section>
  );
}
