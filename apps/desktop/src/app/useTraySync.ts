import { useEffect } from "react";
import { navigateToDeepLink } from "@/lib/deepLink";
import { isDndScheduleQuietNow, loadDndSchedule } from "@/lib/dndSchedule";
import { computeTrayUnreadSummary, formatWindowBadgeTitle, loadTrayPrefs } from "@/lib/trayPrefs";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

function pushTrayAndDockState(
  unreadCount: number,
  hasUnreads: boolean,
  dndActive: boolean,
  showDockBadge: boolean,
): void {
  if (typeof document !== "undefined") {
    document.title = formatWindowBadgeTitle(unreadCount, hasUnreads, showDockBadge);
  }
  void tauriApi.updateTrayState(unreadCount, hasUnreads, dndActive, showDockBadge).catch(() => {});
}

function consumePendingDeepLink(): void {
  void tauriApi
    .takePendingDeepLink()
    .then((target) => {
      if (!target) return;
      const s = useAppStore.getState();
      void navigateToDeepLink(target, {
        activeWorkspaceId: s.activeWorkspaceId,
        setActivePanel: s.setActivePanel,
        setRailView: s.setRailView,
        setHomeSubView: s.setHomeSubView,
        setSearchOpen: s.setSearchOpen,
        selectWorkspace: s.selectWorkspace,
        selectChannel: s.selectChannel,
        openSearchHit: s.openSearchHit,
      });
    })
    .catch(() => {});
}

/** Keeps the native System Tray / Menu Bar and OS Dock / Taskbar unread badge in sync. */
export function useTraySync(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const mutedByWorkspace = useAppStore((s) => s.mutedByWorkspace);

  useEffect(() => {
    const prefs = loadTrayPrefs();
    void tauriApi.setMinimizeToTray(prefs.minimizeToTray).catch(() => {});

    // Consume any cold-start slack:// deep link passed via OS protocol launch.
    consumePendingDeepLink();

    let active = true;
    let unlisten: (() => void) | null = null;
    void tauriApi
      .onTrayAction((action) => {
        if (!active) return;
        const s = useAppStore.getState();
        const wsId = s.activeWorkspaceId;
        const showBadge = loadTrayPrefs().showDockBadge;
        if (action === "deep_link") {
          consumePendingDeepLink();
        } else if (action === "open_status") {
          s.setActivePanel("messages");
          window.dispatchEvent(new CustomEvent("slacklite:open-status-modal"));
        } else if (action === "dnd_1h" && wsId) {
          void tauriApi.setUserDnd(wsId, 60).catch(() => {});
          pushTrayAndDockState(0, false, true, showBadge);
        } else if (action === "dnd_resume" && wsId) {
          void tauriApi.setUserDnd(wsId, 0).catch(() => {});
          const muted = new Set(s.mutedByWorkspace[wsId] ?? []);
          const summary = computeTrayUnreadSummary(s.conversations, muted);
          pushTrayAndDockState(summary.unreadCount, summary.hasUnreads, false, showBadge);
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

  useEffect(() => {
    const muted = new Set(activeWorkspaceId ? (mutedByWorkspace[activeWorkspaceId] ?? []) : []);
    const { unreadCount, hasUnreads } = computeTrayUnreadSummary(conversations, muted);
    const dndActive = isDndScheduleQuietNow(loadDndSchedule());
    pushTrayAndDockState(unreadCount, hasUnreads, dndActive, loadTrayPrefs().showDockBadge);
  }, [activeWorkspaceId, conversations, mutedByWorkspace]);
}
