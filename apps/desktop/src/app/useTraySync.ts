import { useEffect } from "react";
import { isDndScheduleQuietNow, loadDndSchedule } from "@/lib/dndSchedule";
import { computeTrayUnreadSummary, loadTrayPrefs } from "@/lib/trayPrefs";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

/** Keeps the native System Tray / Menu Bar unread badge, tooltip, and quick actions in sync. */
export function useTraySync(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const mutedByWorkspace = useAppStore((s) => s.mutedByWorkspace);

  // Sync minimize-to-tray preference on startup and listen for native tray menu actions.
  useEffect(() => {
    const prefs = loadTrayPrefs();
    void tauriApi.setMinimizeToTray(prefs.minimizeToTray).catch(() => {});

    let active = true;
    let unlisten: (() => void) | null = null;
    void tauriApi
      .onTrayAction((action) => {
        if (!active) return;
        const s = useAppStore.getState();
        const wsId = s.activeWorkspaceId;
        if (action === "open_status") {
          s.setActivePanel("messages");
          window.dispatchEvent(new CustomEvent("slacklite:open-status-modal"));
        } else if (action === "dnd_1h" && wsId) {
          void tauriApi.setUserDnd(wsId, 60).catch(() => {});
          void tauriApi.updateTrayState(0, false, true).catch(() => {});
        } else if (action === "dnd_resume" && wsId) {
          void tauriApi.setUserDnd(wsId, 0).catch(() => {});
          const muted = new Set(s.mutedByWorkspace[wsId] ?? []);
          const summary = computeTrayUnreadSummary(s.conversations, muted);
          void tauriApi
            .updateTrayState(summary.unreadCount, summary.hasUnreads, false)
            .catch(() => {});
        }
      })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  // Push unread mention count / dot + DND quiet status whenever conversations change.
  useEffect(() => {
    const muted = new Set(activeWorkspaceId ? (mutedByWorkspace[activeWorkspaceId] ?? []) : []);
    const { unreadCount, hasUnreads } = computeTrayUnreadSummary(conversations, muted);
    const dndActive = isDndScheduleQuietNow(loadDndSchedule());
    void tauriApi.updateTrayState(unreadCount, hasUnreads, dndActive).catch(() => {});
  }, [activeWorkspaceId, conversations, mutedByWorkspace]);
}
