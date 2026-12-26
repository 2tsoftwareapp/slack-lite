import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { useOutboxStore } from "@/lib/outboxStore";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import type { Message, OutboxItem } from "@/types";

export async function flushWorkspaceOutbox(workspaceId: string): Promise<number> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
  return useOutboxStore.getState().flush(
    workspaceId,
    (item: OutboxItem) =>
      tauriApi.sendMessage(
        item.workspaceId,
        item.channelId,
        item.text,
        item.threadTs ?? undefined,
      ),
    (created: Message, item: OutboxItem) => {
      const state = useAppStore.getState();
      if (state.activeWorkspaceId !== item.workspaceId || state.activeChannelId !== item.channelId) {
        return;
      }
      if (item.threadTs) {
        if (state.activeThreadTs === item.threadTs) {
          useAppStore.setState({ threadMessages: [...state.threadMessages, created] });
        }
      } else {
        useAppStore.setState({ messages: [...state.messages, created] });
      }
    },
  );
}

export function useOutboxFlusher(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const realtimeConnected = useRealtimeStore((s) => s.connected);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) {
      useOutboxStore.getState().clearMemory();
      return;
    }
    void useOutboxStore.getState().load(activeWorkspaceId);
  }, [activeWorkspaceId, bootstrapped]);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) return;

    const tryFlush = () => {
      void flushWorkspaceOutbox(activeWorkspaceId);
    };

    if (realtimeConnected) tryFlush();
    window.addEventListener("online", tryFlush);
    return () => window.removeEventListener("online", tryFlush);
  }, [activeWorkspaceId, bootstrapped, realtimeConnected]);
}
