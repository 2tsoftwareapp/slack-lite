type Listener = () => void;

export interface IpcStats {
  activeCalls: number;
  totalCalls: number;
  failedCalls: number;
  avgLatencyMs: number;
  slowestCommand: string | null;
  slowestLatencyMs: number;
}

let activeIpcCount = 0;
let totalIpcCalls = 0;
let failedIpcCalls = 0;
let totalLatencyMs = 0;
let slowestCommand: string | null = null;
let slowestLatencyMs = 0;

const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Increments the global active Rust IPC counter (called by `invokeRust`). */
export function beginIpcCall(): void {
  activeIpcCount += 1;
  emit();
}

/** Decrements the global active Rust IPC counter when an IPC call settles. */
export function endIpcCall(): void {
  activeIpcCount = Math.max(0, activeIpcCount - 1);
  emit();
}

/** Records timing and outcome for an IPC command (used by Resource Monitor). */
export function recordIpcTiming(command: string, durationMs: number, ok: boolean): void {
  const safeMs = Math.max(0, Math.round(durationMs));
  totalIpcCalls += 1;
  totalLatencyMs += safeMs;
  if (!ok) {
    failedIpcCalls += 1;
  }
  if (safeMs >= slowestLatencyMs) {
    slowestLatencyMs = safeMs;
    slowestCommand = command;
  }
}

/** Current count of non-silent in-flight Rust IPC calls across the whole app. */
export function getActiveIpcCount(): number {
  return activeIpcCount;
}

/** Snapshot of cumulative frontend-to-Rust IPC health metrics. */
export function getIpcStats(): IpcStats {
  return {
    activeCalls: activeIpcCount,
    totalCalls: totalIpcCalls,
    failedCalls: failedIpcCalls,
    avgLatencyMs: totalIpcCalls > 0 ? Math.round(totalLatencyMs / totalIpcCalls) : 0,
    slowestCommand,
    slowestLatencyMs,
  };
}

/** Subscribe to global active Rust IPC count changes (compatible with `useSyncExternalStore`). */
export function subscribeActiveIpc(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetIpcTracker(): void {
  activeIpcCount = 0;
  totalIpcCalls = 0;
  failedIpcCalls = 0;
  totalLatencyMs = 0;
  slowestCommand = null;
  slowestLatencyMs = 0;
  emit();
}
