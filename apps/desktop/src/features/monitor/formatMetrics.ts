import type { IpcStats } from "@/lib/asyncState/tracker";
import type { DetailedMetrics, ProcessRole } from "@/types";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return idx === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[idx]}`;
}

export function formatUptime(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const remSecs = safe % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${remSecs}s`;
  return `${remSecs}s`;
}

export function formatRelativeMs(timestampMs: number | null, nowMs = Date.now()): string {
  if (timestampMs === null) return "Never";
  const diffSecs = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSecs < 5) return "Just now";
  if (diffSecs < 60) return `${diffSecs}s ago`;
  const mins = Math.floor(diffSecs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function formatRoleLabel(role: ProcessRole): string {
  switch (role) {
    case "core":
      return "Rust core";
    case "webview_renderer":
      return "WebView renderer";
    case "webview_network":
      return "WebView network";
    case "webview_gpu":
      return "WebView GPU";
    default:
      return "Helper";
  }
}

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
  };
}

export function readJsHeapMb(): { usedMb: number; totalMb: number } | null {
  const perf = globalThis.performance as PerformanceWithMemory | undefined;
  if (!perf?.memory) return null;
  const mb = 1024 * 1024;
  return {
    usedMb: Math.round((perf.memory.usedJSHeapSize / mb) * 10) / 10,
    totalMb: Math.round((perf.memory.totalJSHeapSize / mb) * 10) / 10,
  };
}

/**
 * Builds a redacted, privacy-safe diagnostics payload (zero tokens, URLs, or workspace names).
 */
export function buildDiagnosticsJson(metrics: DetailedMetrics, ipc: IpcStats): string {
  const payload = {
    capturedAt: new Date().toISOString(),
    summary: metrics.summary,
    peakRssMb: metrics.peakRssMb,
    systemRamMb: {
      used: metrics.systemUsedRamMb,
      total: metrics.systemTotalRamMb,
    },
    cpuCoreCount: metrics.cpuCoreCount,
    uptimeSecs: metrics.uptimeSecs,
    totalThreads: metrics.totalThreads,
    processCount: metrics.processes.length,
    processes: metrics.processes.map((p) => ({
      role: p.role,
      rssMb: p.rssMb,
      cpuPercent: p.cpuPercent,
      threadCount: p.threadCount,
    })),
    storage: metrics.storage,
    network: metrics.network,
    ipc,
    jsHeapMb: readJsHeapMb(),
  };
  return JSON.stringify(payload, null, 2);
}
