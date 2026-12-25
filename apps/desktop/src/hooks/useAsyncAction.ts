import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  cancelAsyncActions,
  getActiveIpcCount,
  idleState,
  runAsyncAction,
  subscribeActiveIpc,
  type AsyncState,
  type ConcurrencyMode,
} from "@/lib/asyncState";
import type { CommandError } from "@/types";

export interface UseAsyncActionOptions<TArgs extends unknown[], TResult> {
  key: string;
  mode?: ConcurrencyMode;
  timeoutMs?: number;
  task: (...args: TArgs) => Promise<TResult>;
}

export interface UseAsyncActionReturn<TArgs extends unknown[], TResult> {
  state: AsyncState;
  status: AsyncState["status"];
  loading: boolean;
  done: boolean;
  error: CommandError | null;
  data: TResult | null;
  run: (...args: TArgs) => Promise<TResult | null>;
  cancel: () => void;
  reset: () => void;
}

/**
 * React hook wrapper for component-level Rust IPC calls.
 * Tracks `idle -> loading -> success | error`, handles concurrency, and prevents
 * state updates after unmount.
 */
export function useAsyncAction<TArgs extends unknown[], TResult>({
  key,
  mode = "latest",
  timeoutMs = 30_000,
  task,
}: UseAsyncActionOptions<TArgs, TResult>): UseAsyncActionReturn<TArgs, TResult> {
  const [state, setState] = useState<AsyncState>(() => idleState());
  const [data, setData] = useState<TResult | null>(null);
  const mountedRef = useRef(true);
  const taskRef = useRef(task);
  taskRef.current = task;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelAsyncActions(key);
    };
  }, [key]);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | null> => {
      const result = await runAsyncAction({
        key,
        mode,
        timeoutMs,
        onStart: (next) => {
          if (mountedRef.current) setState(next);
        },
        task: () => taskRef.current(...args),
        onSuccess: (value, next) => {
          if (mountedRef.current) {
            setData(value);
            setState(next);
          }
        },
        onError: (_err, next) => {
          if (mountedRef.current) setState(next);
        },
      });
      return result.ok ? result.data : null;
    },
    [key, mode, timeoutMs],
  );

  const cancel = useCallback(() => {
    cancelAsyncActions(key);
    if (mountedRef.current) setState(idleState());
  }, [key]);

  const reset = useCallback(() => {
    if (mountedRef.current) {
      setState(idleState());
      setData(null);
    }
  }, []);

  return {
    state,
    status: state.status,
    loading: state.status === "loading",
    done: state.status === "success",
    error: state.error,
    data,
    run,
    cancel,
    reset,
  };
}

/** Reactive count of all non-silent Rust IPC calls currently in flight. */
export function useActiveIpcCount(): number {
  return useSyncExternalStore(subscribeActiveIpc, getActiveIpcCount, () => 0);
}
