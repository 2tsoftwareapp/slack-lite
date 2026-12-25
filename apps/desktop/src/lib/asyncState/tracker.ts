type Listener = () => void;

let activeIpcCount = 0;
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

/** Current count of non-silent in-flight Rust IPC calls across the whole app. */
export function getActiveIpcCount(): number {
  return activeIpcCount;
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
  emit();
}
