import { listen, type UnlistenFn } from "@tauri-apps/api/event";

/** Safe Tauri event listener that returns a no-op unlisten in non-Tauri browser previews. */
export async function safeListen<T>(event: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  if (typeof window === "undefined" || !("__TAURI_EVENT_PLUGIN_INTERNALS__" in window)) {
    return () => {};
  }
  const unlisten = await listen<T>(event, (e) => cb(e.payload));
  return () => {
    try {
      void Promise.resolve(unlisten()).catch(() => {});
    } catch {
      // Ignore cleanup errors outside Tauri runtime.
    }
  };
}
