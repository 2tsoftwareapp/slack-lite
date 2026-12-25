import { useEffect, useState } from "react";
import { Activity, Check, Copy, Pause, Play, RefreshCw } from "lucide-react";
import { getIpcStats } from "@/lib/asyncState/tracker";
import { useAppStore } from "@/stores/useAppStore";
import { ProcessTreeTable } from "./ProcessTreeTable";
import { ResourceSummaryStrip } from "./ResourceSummaryStrip";
import { ResourceTimelineChart } from "./ResourceTimelineChart";
import { StorageAndNetworkPanel } from "./StorageAndNetworkPanel";
import { buildDiagnosticsJson } from "./formatMetrics";

const INTERVAL_OPTIONS: ReadonlyArray<{ label: string; ms: 1000 | 2000 | 5000 }> = [
  { label: "1s", ms: 1000 },
  { label: "2s", ms: 2000 },
  { label: "5s", ms: 5000 },
];

export function ResourceMonitorView() {
  const {
    workspaces,
    detailedMetrics,
    monitorPaused,
    monitorIntervalMs,
    optimizeDbReq,
    setMonitorPaused,
    setMonitorIntervalMs,
    refreshDetailedMetrics,
    optimizeLocalDb,
    setActivePanel,
  } = useAppStore();

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void refreshDetailedMetrics();
    if (monitorPaused) return;
    const timer = window.setInterval(() => {
      void refreshDetailedMetrics();
    }, monitorIntervalMs);
    return () => window.clearInterval(timer);
  }, [monitorIntervalMs, monitorPaused, refreshDetailedMetrics]);

  const handleCopyDiagnostics = async () => {
    if (!detailedMetrics) return;
    try {
      await navigator.clipboard.writeText(
        buildDiagnosticsJson(detailedMetrics, getIpcStats()),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable outside secure desktop context.
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[var(--sl-canvas-bg)] px-7 py-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--sl-presence-online)]" />
              <h1 className="text-lg font-bold text-[var(--sl-text-primary)]">
                Resource monitor
              </h1>
              <span className="inline-flex items-center gap-1 rounded bg-[var(--sl-canvas-surface)] px-2 py-0.5 text-[11px] text-[var(--sl-text-muted)]">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: monitorPaused
                      ? "var(--sl-text-muted)"
                      : "var(--sl-presence-online)",
                  }}
                />
                {monitorPaused ? "Paused" : `Live (${monitorIntervalMs / 1000}s)`}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--sl-text-muted)]">
              Real-time RAM, CPU, WebView child processes, SQLite storage, and network activity
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-0.5 text-xs">
              {INTERVAL_OPTIONS.map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => setMonitorIntervalMs(opt.ms)}
                  className={`rounded px-2 py-1 text-[11px] font-medium ${
                    monitorIntervalMs === opt.ms
                      ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                      : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setMonitorPaused(!monitorPaused)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              {monitorPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {monitorPaused ? "Resume" : "Pause"}
            </button>

            <button
              type="button"
              onClick={() => void refreshDetailedMetrics()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
              title="Sample now"
            >
              <RefreshCw className="h-3 w-3" />
            </button>

            <button
              type="button"
              disabled={!detailedMetrics}
              onClick={() => void handleCopyDiagnostics()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy JSON"}
            </button>

            {workspaces.length > 0 && (
              <button
                type="button"
                onClick={() => setActivePanel("messages")}
                className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                Back to messages
              </button>
            )}
          </div>
        </div>

        {!detailedMetrics ? (
          <div className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-6 text-xs text-[var(--sl-text-muted)]">
            Live resource telemetry is available inside the Tauri desktop runtime.
          </div>
        ) : (
          <>
            <ResourceSummaryStrip metrics={detailedMetrics} />

            <ResourceTimelineChart
              history={detailedMetrics.history}
              targetMb={detailedMetrics.summary.targetMb}
            />

            <ProcessTreeTable
              processes={detailedMetrics.processes}
              totalRssMb={detailedMetrics.summary.rssMb}
            />

            <StorageAndNetworkPanel
              storage={detailedMetrics.storage}
              network={detailedMetrics.network}
              ipc={getIpcStats()}
              providerMode={detailedMetrics.summary.providerMode}
              optimizingDb={optimizeDbReq.status === "loading"}
              onOptimizeDb={() => void optimizeLocalDb()}
            />
          </>
        )}
      </div>
    </div>
  );
}
