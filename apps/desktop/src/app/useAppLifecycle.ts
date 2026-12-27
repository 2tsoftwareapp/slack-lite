import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { isExternalHref, openExternalUrl } from "@/lib/externalLink";
import { tauriApi } from "@/services/tauri";
import { useNotificationPoller } from "./useNotificationPoller";
import { useRealtimeEvents } from "./useRealtimeEvents";
import { useOutboxFlusher } from "./useOutboxFlusher";
import { useTraySync } from "./useTraySync";

const METRICS_POLL_INTERVAL_MS = 30_000;

export function useAppLifecycle(): void {
  useNotificationPoller();
  useRealtimeEvents();
  useOutboxFlusher();
  useTraySync();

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

    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!isExternalHref(href)) return;
      e.preventDefault();
      void openExternalUrl(href!);
    };
    document.addEventListener("click", onDocumentClick);

    // Suppress native Tauri/WebView browser context menu ("Inspect Element" / "Reload")
    // everywhere except editable text inputs so native Copy/Paste still works there.
    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, [contenteditable="true"], [contenteditable=""]',
        )
      ) {
        return;
      }
      e.preventDefault();
    };
    document.addEventListener("contextmenu", onContextMenu);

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
      if (typeof document !== "undefined" && document.hidden) return;
      void refreshMetrics();
    }, METRICS_POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("contextmenu", onContextMenu);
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
