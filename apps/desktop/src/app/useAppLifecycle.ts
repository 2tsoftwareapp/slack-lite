import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { tauriApi } from "@/services/tauri";

const METRICS_POLL_INTERVAL_MS = 15_000;

export function useAppLifecycle(): void {
  const {
    bootstrap,
    handleWebviewImported,
    handleWebviewEnded,
    refreshMetrics,
    refreshActiveSession,
    clearExternalLoginPending,
  } = useAppStore();

  useEffect(() => {
    void bootstrap();

    const onWindowFocus = () => {
      const state = useAppStore.getState();
      if (state.externalLoginPending && state.activeWorkspaceId) {
        clearExternalLoginPending();
        void refreshActiveSession();
      }
    };
    window.addEventListener("focus", onWindowFocus);

    const cleanups: Array<() => void> = [];
    void tauriApi
      .onWebviewSessionImported((result) => {
        void handleWebviewImported(result);
      })
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    void tauriApi
      .onWebviewLoginCancelled(() => handleWebviewEnded(false))
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    void tauriApi
      .onWebviewLoginTimeout(() => handleWebviewEnded(true))
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    const interval = window.setInterval(() => {
      void refreshMetrics();
    }, METRICS_POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("focus", onWindowFocus);
      window.clearInterval(interval);
      for (const unlisten of cleanups) {
        unlisten();
      }
    };
  }, [
    bootstrap,
    clearExternalLoginPending,
    handleWebviewEnded,
    handleWebviewImported,
    refreshActiveSession,
    refreshMetrics,
  ]);
}
