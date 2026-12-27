import { useEffect, useRef } from "react";
import { useOutboxStore } from "@/lib/outboxStore";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Message, OutboxItem } from "@/types";

export async function flushWorkspaceOutbox(workspaceId: string): Promise<number> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
  return useOutboxStore.getState().flush(
    workspaceId,
    (item: OutboxItem) =>
      tauriApi.sendMessage(item.workspaceId, item.channelId, item.text, item.threadTs ?? undefined),
    (created: Message, item: OutboxItem) => {
      const state = useAppStore.getState();
      if (
        state.activeWorkspaceId !== item.workspaceId ||
        state.activeChannelId !== item.channelId
      ) {
        return;
      }
      if (item.threadTs) {
        if (
          state.activeThreadTs === item.threadTs &&
          !state.threadMessages.some((message) => message.ts === created.ts)
        ) {
          useAppStore.setState({ threadMessages: [...state.threadMessages, created] });
        }
      } else if (!state.messages.some((message) => message.ts === created.ts)) {
        useAppStore.setState({ messages: [...state.messages, created] });
      }
    },
  );
}

export function useOutboxFlusher(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const realtimeConnected = useRealtimeStore((s) => s.connected);

  const outboxLoad = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) {
      outboxLoad.current = null;
      useOutboxStore.getState().clearMemory();
      return;
    }
    outboxLoad.current = useOutboxStore.getState().load(activeWorkspaceId);
  }, [activeWorkspaceId, bootstrapped]);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) return;

    let cancelled = false;
    const tryFlush = async () => {
      await outboxLoad.current;
      if (!cancelled) await flushWorkspaceOutbox(activeWorkspaceId);
    };

    if (realtimeConnected) void tryFlush();
    window.addEventListener("online", tryFlush);
    return () => {
      cancelled = true;
      window.removeEventListener("online", tryFlush);
    };
  }, [activeWorkspaceId, bootstrapped, realtimeConnected]);
}
