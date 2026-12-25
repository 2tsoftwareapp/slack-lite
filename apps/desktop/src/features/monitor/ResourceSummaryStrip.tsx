import type { DetailedMetrics } from "@/types";
import { formatUptime } from "./formatMetrics";

interface ResourceSummaryStripProps {
  metrics: DetailedMetrics;
}

export function ResourceSummaryStrip({ metrics }: ResourceSummaryStripProps) {
  const { summary } = metrics;
  const totalRss = summary.rssMb;
  const coreRss = summary.coreRssMb;
  const webviewRss = Math.max(0, totalRss - coreRss);
  const targetMb = summary.targetMb;
  const budgetPct = Math.min(100, (totalRss / targetMb) * 100);
  const underBudget = totalRss < targetMb;
  const systemSharePct =
    metrics.systemTotalRamMb > 0 ? (totalRss / metrics.systemTotalRamMb) * 100 : 0;

  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <span className="text-xs text-[var(--sl-text-muted)]">Total app RAM</span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
            <span
              className="text-2xl font-bold tabular-nums"
              style={{
                color: underBudget
                  ? "var(--sl-presence-online)"
                  : "var(--sl-presence-warn)",
              }}
            >
              {totalRss.toFixed(1)} MB
            </span>
            <span className="text-xs text-[var(--sl-text-muted)]">
              / {targetMb} MB budget · Peak {metrics.peakRssMb.toFixed(1)} MB ·{" "}
              {systemSharePct.toFixed(2)}% of {(metrics.systemTotalRamMb / 1024).toFixed(0)} GB RAM
            </span>
          </div>
        </div>
        <div className="text-right text-xs text-[var(--sl-text-muted)]">
          <span>
            Rust core{" "}
            <strong className="tabular-nums text-[var(--sl-text-primary)]">
              {coreRss.toFixed(1)} MB
            </strong>
          </span>
          <span className="mx-2">·</span>
          <span>
            WebView{" "}
            <strong className="tabular-nums text-[var(--sl-text-primary)]">
              {webviewRss.toFixed(1)} MB
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--sl-canvas-bg)]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${budgetPct}%`,
            backgroundColor: underBudget
              ? "var(--sl-presence-online)"
              : "var(--sl-presence-warn)",
          }}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-[var(--sl-canvas-border)] pt-3 text-xs text-[var(--sl-text-muted)]">
        <span>
          CPU{" "}
          <strong className="tabular-nums text-[var(--sl-text-primary)]">
            {summary.cpuPercent.toFixed(1)}%
          </strong>{" "}
          ({metrics.cpuCoreCount} cores)
        </span>
        <span>
          Virtual{" "}
          <strong className="tabular-nums text-[var(--sl-text-primary)]">
            {summary.virtualMb.toFixed(0)} MB
          </strong>
        </span>
        <span>
          Processes{" "}
          <strong className="tabular-nums text-[var(--sl-text-primary)]">
            {metrics.processes.length}
          </strong>
        </span>
        {metrics.totalThreads !== null && (
          <span>
            Threads{" "}
            <strong className="tabular-nums text-[var(--sl-text-primary)]">
              {metrics.totalThreads}
            </strong>
          </span>
        )}
        <span>
          Uptime{" "}
          <strong className="tabular-nums text-[var(--sl-text-primary)]">
            {formatUptime(metrics.uptimeSecs)}
          </strong>
        </span>
      </div>
    </section>
  );
}
