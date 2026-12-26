import { invoke } from "@tauri-apps/api/core";
import { beginIpcCall, endIpcCall, recordIpcTiming } from "@/lib/asyncState/tracker";
import type { CommandError } from "@/types";

export function normalizeCommandError(error: unknown): CommandError {
  if (error && typeof error === "object" && "code" in error && "message" in error) {
    const err = error as CommandError;
    return {
      code: err.code,
      message: String(err.message),
      hint: err.hint ?? null,
      fallbackAvailable: Boolean(err.fallbackAvailable),
    };
  }
  return {
    code: "internal_error",
    message: error instanceof Error ? error.message : String(error),
    hint: null,
    fallbackAvailable: false,
  };
}

export interface InvokeOptions {
  /** Skip incrementing the global active-IPC indicator (used for background telemetry). */
  silent?: boolean;
}

/**
 * Single wrapped IPC boundary for every Rust command.
 * Tracks global in-flight calls and normalizes all errors into `CommandError`.
 */
export async function invokeRust<T>(
  command: string,
  args?: Record<string, unknown>,
  options?: InvokeOptions,
): Promise<T> {
  const track = !options?.silent;
  const startedAt = performance.now();
  if (track) beginIpcCall();
  try {
    const result = await invoke<T>(command, args);
    recordIpcTiming(command, performance.now() - startedAt, true);
    return result;
  } catch (err) {
    recordIpcTiming(command, performance.now() - startedAt, false);
    throw normalizeCommandError(err);
  } finally {
    if (track) endIpcCall();
  }
}
