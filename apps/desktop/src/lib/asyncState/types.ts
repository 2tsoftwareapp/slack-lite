import type { CommandError } from "@/types";

export type AsyncStatus = "idle" | "loading" | "success" | "error";

export interface AsyncState<TError = CommandError> {
  status: AsyncStatus;
  error: TError | null;
  startedAt: number | null;
  finishedAt: number | null;
}

export function idleState<TError = CommandError>(): AsyncState<TError> {
  return {
    status: "idle",
    error: null,
    startedAt: null,
    finishedAt: null,
  };
}

export function loadingState<TError = CommandError>(): AsyncState<TError> {
  return {
    status: "loading",
    error: null,
    startedAt: Date.now(),
    finishedAt: null,
  };
}

export function successState<TError = CommandError>(
  startedAt: number | null = null,
): AsyncState<TError> {
  return {
    status: "success",
    error: null,
    startedAt,
    finishedAt: Date.now(),
  };
}

export function errorState<TError = CommandError>(
  error: TError,
  startedAt: number | null = null,
): AsyncState<TError> {
  return {
    status: "error",
    error,
    startedAt,
    finishedAt: Date.now(),
  };
}

export function isAsyncLoading(state: AsyncState): boolean {
  return state.status === "loading";
}
