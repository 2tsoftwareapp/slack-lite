import { Database, Loader2, Network, Sparkles } from "lucide-react";
import type { IpcStats } from "@/lib/asyncState/tracker";
import type { NetworkMetrics, StorageMetrics } from "@/types";
import { formatBytes, formatRelativeMs, readJsHeapMb } from "./formatMetrics";

interface StorageAndNetworkPanelProps {
  storage: StorageMetrics;
  network: NetworkMetrics;
  ipc: IpcStats;
  providerMode: "browser_session" | "official_oauth";
  optimizingDb: boolean;
  onOptimizeDb: () => void;
}

export function StorageAndNetworkPanel({
  storage,
  network,
  ipc,
  providerMode,
  optimizingDb,
  onOptimizeDb,
}: StorageAndNetworkPanelProps) {
  const totalSqliteBytes = storage.dbBytes + storage.walBytes + storage.shmBytes;
  const jsHeap = readJsHeapMb();

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--sl-text-secondary)]" />
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Storage &amp; local cache
            </h2>
          </div>
          <button
            type="button"
            disabled={optimizingDb}
            onClick={onOptimizeDb}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            {optimizingDb ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            Optimize DB
          </button>
        </div>

        <dl className="divide-y divide-[var(--sl-canvas-border)] text-xs">
          <StatRow
            label="SQLite database total"
            value={formatBytes(totalSqliteBytes)}
            detail={`DB ${formatBytes(storage.dbBytes)} · WAL ${formatBytes(storage.walBytes)}`}
          />
          <StatRow
            label="Cached messages"
            value={storage.cachedMessageCount.toLocaleString()}
            detail={`${storage.conversationCount.toLocaleString()} conversations · ${storage.workspaceCount} workspace${storage.workspaceCount === 1 ? "" : "s"}`}
          />
          <StatRow
            label="Local search index"
            value={storage.ftsEnabled ? "FTS5 trigram active" : "LIKE fallback"}
          />
          <StatRow
            label="Downloaded files"
            value={formatBytes(storage.downloadsBytes)}
            detail="Downloads/SlackLite"
          />
        </dl>
      </section>

      <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-[var(--sl-text-secondary)]" />
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Network &amp; IPC health
            </h2>
          </div>
          <span className="rounded bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-muted)]">
            {providerMode === "browser_session" ? "Local session" : "OAuth"}
          </span>
        </div>

        <dl className="divide-y divide-[var(--sl-canvas-border)] text-xs">
          <StatRow
            label="Slack API requests"
            value={`${network.totalRequests.toLocaleString()} total`}
            detail={`${network.inFlightRequests} active · ${network.failedRequests} err · ${network.rateLimitedCount} rate-limited`}
          />
          <StatRow
            label="Data transferred"
            value={`${formatBytes(network.bytesReceived)} ↓`}
            detail={`${formatBytes(network.bytesSent)} ↑ sent`}
          />
          <StatRow
            label="Last Slack response"
            value={network.lastLatencyMs !== null ? `${network.lastLatencyMs} ms` : "—"}
            detail={formatRelativeMs(network.lastSyncAtMs)}
          />
          <StatRow
            label="Frontend ↔ Rust IPC"
            value={`${ipc.totalCalls.toLocaleString()} calls (avg ${ipc.avgLatencyMs} ms)`}
            detail={
              ipc.slowestCommand
                ? `Slowest: ${ipc.slowestCommand} (${ipc.slowestLatencyMs} ms)`
                : "No commands recorded yet"
            }
          />
          {jsHeap && (
            <StatRow
              label="WebView JS heap"
              value={`${jsHeap.usedMb.toFixed(1)} MB`}
              detail={`of ${jsHeap.totalMb.toFixed(1)} MB allocated`}
            />
          )}
        </dl>
      </section>
    </div>
  );
}

function StatRow({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-[var(--sl-text-muted)]">{label}</dt>
      <dd className="text-right">
        <span className="font-medium tabular-nums text-[var(--sl-text-primary)]">{value}</span>
        {detail && (
          <p className="text-[11px] text-[var(--sl-text-muted)]">{detail}</p>
        )}
      </dd>
    </div>
  );
}
