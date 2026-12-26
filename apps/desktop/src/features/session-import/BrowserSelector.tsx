import { Chrome, Globe, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/components/ui";
import type { BrowserId, DetectedBrowser } from "@/types";

interface BrowserSelectorProps {
  browsers: DetectedBrowser[];
  selectedBrowserId: BrowserId | null;
  loading: boolean;
  onRefresh: () => void;
  onSelect: (id: BrowserId) => void;
}

export function BrowserSelector({
  browsers,
  selectedBrowserId,
  loading,
  onRefresh,
  onSelect,
}: BrowserSelectorProps) {
  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            1. Select installed browser
          </h2>
          <p className="text-xs text-[var(--sl-text-muted)]">
            Chrome, Edge, Brave, Chromium, and Firefox profiles supported
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Rescan
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Scanning Chromium browser installations...
        </div>
      ) : browsers.length === 0 ? (
        <div className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-4 text-xs text-[var(--sl-text-muted)]">
          No supported Chromium browser profiles were detected automatically. Use the built-in Slack
          sign-in window below to connect directly.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {browsers.map((browser) => {
            const selected = browser.id === selectedBrowserId;
            return (
              <button
                key={browser.id}
                type="button"
                onClick={() => onSelect(browser.id)}
                className="flex flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition-colors"
                style={{
                  borderColor: selected ? "var(--sl-accent)" : "var(--sl-canvas-border)",
                  backgroundColor: selected
                    ? "color-mix(in srgb, var(--sl-accent) 14%, var(--sl-canvas-bg))"
                    : "var(--sl-canvas-bg)",
                  color: "var(--sl-text-primary)",
                }}
              >
                <div className="flex w-full items-center justify-between">
                  {browser.family === "firefox" ? (
                    <Globe className="h-4 w-4 text-[var(--sl-text-muted)]" />
                  ) : (
                    <Chrome className="h-4 w-4 text-[var(--sl-text-muted)]" />
                  )}
                  <span className="text-[11px] text-[var(--sl-text-muted)]">
                    {browser.profileCount} {browser.profileCount === 1 ? "profile" : "profiles"}
                  </span>
                </div>
                <span className="text-xs font-semibold">{browser.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
