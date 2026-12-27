import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Database, HardDrive, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { StorageBreakdown } from "@/types";
import {
  formatStorageBytes,
  loadMediaCacheCapMb,
  MEDIA_CACHE_CAP_OPTIONS,
  saveMediaCacheCapMb,
} from "./storagePrefs";

/** Cache & storage controls: media cache cap, clear cache + vacuum DB, and per-workspace SQLite breakdown. */
export function StorageControlsCard() {
  const qc = useQueryClient();
  const [capMb, setCapMb] = useState<number | null>(() => loadMediaCacheCapMb());
  const [notice, setNotice] = useState<string | null>(null);

  const breakdownQuery = useQuery<StorageBreakdown>({
    queryKey: queryKeys.storageBreakdown(),
    queryFn: () => tauriApi.getStorageBreakdown(),
    staleTime: 30_000,
    retry: false,
  });

  const clearMutation = useMutation({
    mutationFn: (opts: { clearAll: boolean; maxMb: number | null }) =>
      tauriApi.clearLocalCache(opts.clearAll, opts.maxMb),
    onSuccess: (res, opts) => {
      void qc.invalidateQueries({ queryKey: queryKeys.storageBreakdown() });
      setNotice(
        opts.clearAll
          ? `Cleared ${res.deletedFiles} cached files (${formatStorageBytes(res.freedBytes)}) & vacuumed SQLite.`
          : `Trimmed media cache to ${opts.maxMb} MB (${formatStorageBytes(res.freedBytes)} freed).`,
      );
      window.setTimeout(() => setNotice(null), 4000);
    },
  });

  const data = breakdownQuery.data;
  const totalDbBytes = (data?.dbBytes ?? 0) + (data?.walBytes ?? 0);
  const downloadsBytes = data?.downloadsBytes ?? 0;
  const maxWsBytes = Math.max(1, ...(data?.workspaces.map((w) => w.estimatedBytes) ?? [1]));

  return (
    <section
      data-storage-controls="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Cache &amp; storage controls
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Configure local media cache cap, clear cached downloads, and inspect per-workspace
              SQLite usage.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Refresh storage breakdown"
            onClick={() => void breakdownQuery.refetch()}
            className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${breakdownQuery.isFetching ? "animate-spin" : ""}`}
            />
          </button>
          <button
            type="button"
            data-storage-clear-btn="true"
            disabled={clearMutation.isPending}
            onClick={() => clearMutation.mutate({ clearAll: true, maxMb: null })}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-2.5 py-1 text-xs font-medium text-[var(--sl-danger-text)] hover:opacity-90 disabled:opacity-50"
          >
            {clearMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Clear cache
          </button>
        </div>
      </div>

      {notice && (
        <div
          data-storage-notice="true"
          className="mb-3 flex items-center gap-1.5 rounded-md border border-[var(--sl-presence-online)]/40 bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs text-[var(--sl-presence-online)]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3">
          <p className="text-[11px] text-[var(--sl-text-muted)]">SQLite database (DB + WAL)</p>
          <p className="mt-0.5 text-sm font-bold text-[var(--sl-text-primary)]">
            {formatStorageBytes(totalDbBytes)}
          </p>
        </div>
        <div className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3">
          <p className="text-[11px] text-[var(--sl-text-muted)]">Media &amp; downloads cache</p>
          <p className="mt-0.5 text-sm font-bold text-[var(--sl-text-primary)]">
            {formatStorageBytes(downloadsBytes)}
            {capMb !== null && (
              <span className="ml-1.5 text-[11px] font-normal text-[var(--sl-text-muted)]">
                / {capMb >= 1024 ? "1 GB" : `${capMb} MB`}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mb-4 space-y-1.5">
        <span className="text-[11px] font-medium text-[var(--sl-text-secondary)]">
          Media cache cap
        </span>
        <div className="flex flex-wrap gap-1.5">
          {MEDIA_CACHE_CAP_OPTIONS.map((opt) => {
            const active = capMb === opt.valueMb;
            return (
              <button
                key={opt.label}
                type="button"
                data-storage-cap-btn={opt.valueMb === null ? "unlimited" : String(opt.valueMb)}
                onClick={() => {
                  setCapMb(opt.valueMb);
                  saveMediaCacheCapMb(opt.valueMb);
                  if (opt.valueMb !== null) {
                    clearMutation.mutate({ clearAll: false, maxMb: opt.valueMb });
                  }
                }}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--sl-link)] bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]"
                    : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
          <Database className="h-3.5 w-3.5" />
          Per-workspace SQLite breakdown
        </div>
        {data && data.workspaces.length > 0 ? (
          <div data-storage-ws-list="true" className="space-y-2">
            {data.workspaces.map((ws) => {
              const pct = Math.max(4, Math.round((ws.estimatedBytes / maxWsBytes) * 100));
              return (
                <div
                  key={ws.workspaceId}
                  className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--sl-text-primary)]">
                      {ws.workspaceName}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--sl-text-secondary)]">
                      {formatStorageBytes(ws.estimatedBytes)} · {ws.conversationCount} ch ·{" "}
                      {ws.messageCount} msgs
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--sl-canvas-surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--sl-link)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[var(--sl-text-muted)]">No cached workspace data yet.</p>
        )}
      </div>
    </section>
  );
}
