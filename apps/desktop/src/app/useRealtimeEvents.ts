import { useEffect } from "react";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { handleRealtimeEvent } from "./realtimeEventHandler";

export function useRealtimeEvents(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const conversations = useAppStore((s) => s.conversations);
  const workspaces = useAppStore((s) => s.workspaces);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) {
      useRealtimeStore.getState().reset();
      void tauriApi.stopRealtime().catch(() => {});
      return;
    }

    void tauriApi.startRealtime(activeWorkspaceId).catch(() => {});

    const unlistenPromise = tauriApi.onRealtimeEvent(handleRealtimeEvent).catch(() => null);
    const pruneInterval = window.setInterval(() => useRealtimeStore.getState().pruneTyping(), 1500);
    return () => {
      window.clearInterval(pruneInterval);
      void unlistenPromise.then((fn) => fn?.());
    };
  }, [activeWorkspaceId, bootstrapped]);

  // Seed initial presence for DM users + own user and subscribe on RTM socket.
  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) return;
    const ids = new Set<string>();
    const ownId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId;
    if (ownId) ids.add(ownId);
    for (const c of conversations) {
      if (c.conversationType === "im" && c.dmUserId && !c.isBot) ids.add(c.dmUserId);
    }
    const list = Array.from(ids);
    if (list.length === 0) return;

    void tauriApi.subscribePresence(list).catch(() => {});
    void tauriApi
      .getUsersPresence(activeWorkspaceId, list)
      .then((map) => {
        if (useAppStore.getState().activeWorkspaceId === activeWorkspaceId) {
          useRealtimeStore.getState().setPresenceMap(map);
        }
      })
      .catch(() => {});
  }, [activeWorkspaceId, bootstrapped, conversations.length, workspaces]);
}
