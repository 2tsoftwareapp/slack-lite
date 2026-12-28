import { Activity, RefreshCw } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";

export function RuntimeFootprintCard() {
  const { metrics, refreshMetrics } = useAppStore();
  const underBudget = !metrics || metrics.rssMb < metrics.targetMb;

  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[var(--sl-presence-online)]" />
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">Runtime footprint</h2>
        </div>
        <button
          type="button"
          onClick={() => void refreshMetrics()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <RefreshCw className="h-3 w-3" />
          Measure now
        </button>
      </div>

      {metrics ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricBox
            label="Process memory"
            value={`${metrics.rssMb.toFixed(1)} MB`}
            sub={`Target < ${metrics.targetMb} MB`}
            tone={underBudget ? "ok" : "warn"}
          />
          <MetricBox
            label="Provider mode"
            value={metrics.providerMode === "browser_session" ? "Local session" : "OAuth"}
            sub="SlackProvider trait"
          />
          <MetricBox
            label="Conversations"
            value={String(metrics.conversationCount)}
            sub="SQLite cached"
          />
          <MetricBox
            label="Messages"
            value={String(metrics.cachedMessageCount)}
            sub="SQLite cached"
          />
        </div>
      ) : (
        <p className="text-xs text-[var(--sl-text-muted)]">
          Metrics unavailable outside Tauri runtime.
        </p>
      )}
    </section>
  );
}

function MetricBox({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "ok" | "warn";
}) {
  return (
    <div className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3">
      <p className="text-[11px] text-[var(--sl-text-muted)]">{label}</p>
      <p
        className="mt-1 font-mono text-base font-semibold"
        style={{
          color:
            tone === "ok"
              ? "var(--sl-presence-online)"
              : tone === "warn"
                ? "var(--sl-presence-warn)"
                : "var(--sl-text-primary)",
        }}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-[var(--sl-text-muted)]">{sub}</p>
    </div>
  );
}
