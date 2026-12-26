import { runAsyncAction } from "@/lib/asyncState";
import { isNetworkCommandError, useOutboxStore } from "@/lib/outboxStore";
import { executeLiveSlashCommand } from "@/lib/slashCommands";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import {
  createOptimisticMessage,
  markOptimisticFailed,
  reconcileOptimisticSuccess,
  removeOptimisticMessage,
} from "./optimisticMessage";
import type { AppStore, MessagingSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

export function createSendMessageAction(
  set: StoreSet,
  get: StoreGet,
): MessagingSlice["sendMessage"] {
  return async (text, threadTs) => {
    const { activeWorkspaceId, activeChannelId } = get();
    let trimmed = text.trim();
    if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;

    if (trimmed.startsWith("/")) {
      try {
        const patchConv = (patch: { topic?: string | null; purpose?: string | null }) =>
          set((s) => ({
            conversations: s.conversations.map((c) =>
              c.id === activeChannelId ? { ...c, ...patch } : c,
            ),
          }));
        const outcome = await executeLiveSlashCommand(
          trimmed,
          activeWorkspaceId,
          activeChannelId,
          get(),
          patchConv,
        );
        if (outcome.kind === "handled") return true;
        if (outcome.kind === "transform") trimmed = outcome.text;
      } catch (err) {
        set({ messageError: normalizeCommandError(err) });
        return false;
      }
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await useOutboxStore.getState().enqueue({
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
        threadTs: threadTs ?? null,
        text: trimmed,
      });
      return true;
    }

    const optimistic = createOptimisticMessage(
      get(),
      activeWorkspaceId,
      activeChannelId,
      trimmed,
      threadTs,
    );
    const tempTs = optimistic.ts;
    set((state) => ({
      messageError: null,
      ...(threadTs
        ? state.activeThreadTs === threadTs
          ? { threadMessages: [...state.threadMessages, optimistic] }
          : {}
        : { messages: [...state.messages, optimistic] }),
    }));

    const sendKey = threadTs
      ? `messages:send:thread:${threadTs}`
      : `messages:send:${activeChannelId}`;
    const result = await runAsyncAction({
      key: sendKey,
      mode: "queue",
      timeoutMs: 25_000,
      onStart: (sendReq) => set({ sendReq, sendingMessage: true }),
      task: () => tauriApi.sendMessage(activeWorkspaceId, activeChannelId, trimmed, threadTs),
      onSuccess: (created, sendReq, meta) =>
        set((state) => {
          const sameChannel =
            state.activeWorkspaceId === activeWorkspaceId &&
            state.activeChannelId === activeChannelId;
          const stillSending = meta.remainingInFlight > 0;
          if (!sameChannel) return { sendReq, sendingMessage: stillSending };
          if (threadTs) {
            return {
              sendReq,
              sendingMessage: stillSending,
              ...(state.activeThreadTs === threadTs
                ? { threadMessages: reconcileOptimisticSuccess(state.threadMessages, tempTs, created) }
                : {}),
              messages: state.messages.map((m) =>
                m.ts === threadTs ? { ...m, replyCount: m.replyCount + 1 } : m,
              ),
            };
          }
          return {
            sendReq,
            sendingMessage: stillSending,
            messages: reconcileOptimisticSuccess(state.messages, tempTs, created),
          };
        }),
      onError: (err, sendReq, meta) => {
        const stillSending = meta.remainingInFlight > 0;
        if (isNetworkCommandError(err)) {
          void useOutboxStore.getState().enqueue({
            workspaceId: activeWorkspaceId,
            channelId: activeChannelId,
            threadTs: threadTs ?? null,
            text: trimmed,
            lastError: err.message,
          });
          set((state) => ({
            sendReq,
            sendingMessage: stillSending,
            messageError: null,
            messages: removeOptimisticMessage(state.messages, tempTs),
            threadMessages: removeOptimisticMessage(state.threadMessages, tempTs),
          }));
          return;
        }
        set((state) => ({
          sendReq,
          sendingMessage: stillSending,
          messageError: err,
          messages: markOptimisticFailed(state.messages, tempTs),
          threadMessages: markOptimisticFailed(state.threadMessages, tempTs),
        }));
      },
    });

    if (result.ok) {
      void get().refreshMetrics();
      return true;
    }
    return isNetworkCommandError(result.error);
  };
}
