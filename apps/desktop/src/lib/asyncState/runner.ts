import { normalizeCommandError } from "@/services/tauri";
import type { CommandError } from "@/types";
import { errorState, loadingState, successState, type AsyncState } from "./types";

export type ConcurrencyMode = "latest" | "drop" | "queue" | "parallel";

export interface AsyncCallbackMeta {
  /** Number of other calls with the same `key` still in flight when this call settled. */
  remainingInFlight: number;
}

const latestRequestSeq = new Map<string, number>();
const cancelGeneration = new Map<string, number>();
const inFlightCount = new Map<string, number>();
const keyQueues = new Map<string, Promise<void>>();

export interface RunAsyncOptions<T> {
  /** Logical action key used for concurrency control (e.g. "messages", "messages:send"). */
  key: string;
  /**
   * Concurrency strategy when multiple calls hit the same `key`:
   * - `"latest"` (default): newer call supersedes older in-flight calls (navigation/reads).
   * - `"drop"`: ignore duplicate calls while `key` is already in flight (import/refresh/loadMore).
   * - `"queue"`: run overlapping calls sequentially in FIFO order (sending messages/mutations).
   * - `"parallel"`: allow overlapping calls independently; `meta.remainingInFlight` reports remaining.
   */
  mode?: ConcurrencyMode;
  /** Optional safety timeout (ms) so UI never gets permanently stuck in "loading". */
  timeoutMs?: number;
  /** Called immediately before the async task runs with `status: "loading"`. */
  onStart: (state: AsyncState) => void;
  /** The async Rust IPC invocation. */
  task: () => Promise<T>;
  /** Called when the task resolves and is still active/valid. */
  onSuccess: (data: T, state: AsyncState, meta: AsyncCallbackMeta) => void;
  /** Called when the task rejects or times out and is still active/valid. */
  onError: (error: CommandError, state: AsyncState, meta: AsyncCallbackMeta) => void;
}

export interface RunAsyncResult<T> {
  ok: boolean;
  stale: boolean;
  dropped: boolean;
  data: T | null;
  error: CommandError | null;
}

/**
 * Cancels/invalidates any in-flight or queued calls for the given keys (regardless of mode)
 * so their late responses are discarded (e.g. when switching workspaces or closing panels).
 */
export function cancelAsyncActions(...keys: string[]): void {
  for (const key of keys) {
    latestRequestSeq.set(key, (latestRequestSeq.get(key) ?? 0) + 1);
    cancelGeneration.set(key, (cancelGeneration.get(key) ?? 0) + 1);
  }
}

export function isActionInFlight(key: string): boolean {
  return (inFlightCount.get(key) ?? 0) > 0;
}

function isCancelledOrSuperseded(
  key: string,
  mode: ConcurrencyMode,
  seq: number,
  gen: number,
): boolean {
  if ((cancelGeneration.get(key) ?? 0) !== gen) return true;
  if (mode === "latest" && latestRequestSeq.get(key) !== seq) return true;
  return false;
}

function decrementInFlight(key: string): number {
  const remaining = Math.max(0, (inFlightCount.get(key) ?? 1) - 1);
  if (remaining === 0) {
    inFlightCount.delete(key);
  } else {
    inFlightCount.set(key, remaining);
  }
  return remaining;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs?: number): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject({
        code: "network_error",
        message: `Operation timed out after ${Math.round(timeoutMs / 1000)}s.`,
        hint: "Retry the action or check your Slack connection.",
      } satisfies CommandError);
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function executeNow<T>(
  options: RunAsyncOptions<T>,
  mode: ConcurrencyMode,
  seq: number,
  gen: number,
): Promise<RunAsyncResult<T>> {
  if (isCancelledOrSuperseded(options.key, mode, seq, gen)) {
    decrementInFlight(options.key);
    return { ok: false, stale: true, dropped: false, data: null, error: null };
  }

  const started = loadingState();
  options.onStart(started);

  try {
    const data = await withTimeout(Promise.resolve(options.task()), options.timeoutMs);
    const remainingInFlight = decrementInFlight(options.key);
    if (isCancelledOrSuperseded(options.key, mode, seq, gen)) {
      return { ok: false, stale: true, dropped: false, data: null, error: null };
    }
    const done = successState(started.startedAt);
    options.onSuccess(data, done, { remainingInFlight });
    return { ok: true, stale: false, dropped: false, data, error: null };
  } catch (err) {
    const remainingInFlight = decrementInFlight(options.key);
    if (isCancelledOrSuperseded(options.key, mode, seq, gen)) {
      return { ok: false, stale: true, dropped: false, data: null, error: null };
    }
    const normalized = normalizeCommandError(err);
    const failed = errorState(normalized, started.startedAt);
    options.onError(normalized, failed, { remainingInFlight });
    return { ok: false, stale: false, dropped: false, data: null, error: normalized };
  }
}

/**
 * Wraps any async Rust IPC call with unified lifecycle (`loading -> success | error`),
 * concurrency policies (`latest` / `drop` / `queue` / `parallel`), cancellation, and timeout safety.
 */
export async function runAsyncAction<T>(
  options: RunAsyncOptions<T>,
): Promise<RunAsyncResult<T>> {
  const mode = options.mode ?? "latest";
  const currentInFlight = inFlightCount.get(options.key) ?? 0;

  if (mode === "drop" && currentInFlight > 0) {
    return { ok: false, stale: false, dropped: true, data: null, error: null };
  }

  const seq = (latestRequestSeq.get(options.key) ?? 0) + 1;
  const gen = cancelGeneration.get(options.key) ?? 0;
  latestRequestSeq.set(options.key, seq);
  inFlightCount.set(options.key, currentInFlight + 1);

  if (mode === "queue") {
    const prev = keyQueues.get(options.key);
    let releaseQueue!: () => void;
    const nextTurn = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });
    const chained = prev ? prev.then(() => nextTurn) : nextTurn;
    keyQueues.set(options.key, chained);

    if (prev) {
      await prev;
    }
    try {
      return await executeNow(options, mode, seq, gen);
    } finally {
      releaseQueue();
      if (keyQueues.get(options.key) === chained) {
        keyQueues.delete(options.key);
      }
    }
  }

  return executeNow(options, mode, seq, gen);
}

export function resetAsyncSequences(): void {
  latestRequestSeq.clear();
  cancelGeneration.clear();
  inFlightCount.clear();
  keyQueues.clear();
}
