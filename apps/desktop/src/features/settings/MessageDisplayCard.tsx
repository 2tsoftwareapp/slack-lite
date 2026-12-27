import { useAppStore } from "@/stores/useAppStore";

export function MessageDisplayCard() {
  const messageDensity = useAppStore((state) => state.messageDensity);
  const setMessageDensity = useAppStore((state) => state.setMessageDensity);

  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">Message display</h2>
          <p className="text-xs text-[var(--sl-text-muted)]">
            Choose Cozy (avatars) or Compact (inline timestamps &amp; dense feed)
          </p>
        </div>
        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-xs">
          {(["cozy", "compact"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={messageDensity === mode}
              onClick={() => setMessageDensity(mode)}
              className={`rounded px-3 py-1 font-medium capitalize transition-colors ${
                messageDensity === mode
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
