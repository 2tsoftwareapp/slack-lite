import type { CommandError } from "@/types";
import { runAsyncAction, type ConcurrencyMode } from "./runner";

export interface OptimisticMutationOptions<TData, TSnapshot> {
  key: string;
  mode?: ConcurrencyMode;
  timeoutMs?: number;
  /** Capture state snapshot before optimistic mutation for rollback on error. */
  snapshot: () => TSnapshot;
  /** Synchronously apply optimistic UI update before the Rust IPC resolves. */
  applyOptimistic: () => void;
  /** Async Rust IPC mutation. */
  task: () => Promise<TData>;
  /** Optional reconciliation with confirmed server payload. */
  onSuccess?: (data: TData) => void;
  /** Roll back optimistic state and surface error if the IPC call fails. */
  onRollback: (snapshot: TSnapshot, error: CommandError) => void;
}

/**
 * Shared optimistic-mutation wrapper over `runAsyncAction`:
 * captures snapshot -> applies optimistic state -> runs IPC -> reconciles or rolls back.
 */
export async function runOptimisticMutation<TData, TSnapshot>(
  options: OptimisticMutationOptions<TData, TSnapshot>,
): Promise<boolean> {
  const prev = options.snapshot();
  options.applyOptimistic();

  const result = await runAsyncAction({
    key: options.key,
    mode: options.mode ?? "drop",
    timeoutMs: options.timeoutMs ?? 20_000,
    onStart: () => {},
    task: options.task,
    onSuccess: (data) => options.onSuccess?.(data),
    onError: (err) => options.onRollback(prev, err),
  });
  return result.ok;
}
