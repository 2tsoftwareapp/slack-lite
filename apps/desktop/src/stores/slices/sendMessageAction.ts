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
import type { AppStoreGet, AppStoreSet, MessagingSlice } from "./types";

export function createSendMessageAction(
  set: AppStoreSet,
  get: AppStoreGet,
): MessagingSlice["sendMessage"] {
  return async (text, threadTs, replyBroadcast = false) => {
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

    const enqueue = (lastError?: string) =>
      useOutboxStore.getState().enqueue({
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
        threadTs: threadTs ?? null,
        text: trimmed,
        lastError,
      });

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        await enqueue();
        return true;
      } catch (err) {
        set({ messageError: normalizeCommandError(err) });
        return false;
      }
    }

    const optimistic = createOptimisticMessage(
      get(),
      activeWorkspaceId,
      activeChannelId,
      trimmed,
      threadTs,
    );
    const tempTs = optimistic.ts;
    const broadcastToChannel = Boolean(threadTs && replyBroadcast);
    set((state) => ({
      messageError: null,
      ...(threadTs
        ? {
            ...(state.activeThreadTs === threadTs
              ? { threadMessages: [...state.threadMessages, optimistic] }
              : {}),
            ...(broadcastToChannel ? { messages: [...state.messages, optimistic] } : {}),
          }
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
      task: () =>
        tauriApi.sendMessage(
          activeWorkspaceId,
          activeChannelId,
          trimmed,
          threadTs,
          broadcastToChannel,
        ),
      onSuccess: (created, sendReq, meta) =>
        set((state) => {
          const sameChannel =
            state.activeWorkspaceId === activeWorkspaceId &&
            state.activeChannelId === activeChannelId;
          const stillSending = meta.remainingInFlight > 0;
          if (!sameChannel) return { sendReq, sendingMessage: stillSending };
          if (threadTs) {
            const nextMessages = (
              broadcastToChannel
                ? reconcileOptimisticSuccess(state.messages, tempTs, created)
                : state.messages
            ).map((m) => (m.ts === threadTs ? { ...m, replyCount: m.replyCount + 1 } : m));
            return {
              sendReq,
              sendingMessage: stillSending,
              ...(state.activeThreadTs === threadTs
                ? {
                    threadMessages: reconcileOptimisticSuccess(
                      state.threadMessages,
                      tempTs,
                      created,
                    ),
                  }
                : {}),
              messages: nextMessages,
            };
          }
          return {
            sendReq,
            sendingMessage: stillSending,
            messages: reconcileOptimisticSuccess(state.messages, tempTs, created),
          };
        }),
      onError: (_err, sendReq, meta) =>
        set({ sendReq, sendingMessage: meta.remainingInFlight > 0 }),
    });

    if (result.ok) {
      void get().refreshMetrics();
      return true;
    }

    let failure = result.error;
    if (isNetworkCommandError(failure)) {
      try {
        await enqueue(failure?.message);
        set((state) => ({
          messages: removeOptimisticMessage(state.messages, tempTs),
          threadMessages: removeOptimisticMessage(state.threadMessages, tempTs),
        }));
        return true;
      } catch (err) {
        failure = normalizeCommandError(err);
      }
    }

    set((state) => ({
      ...(state.activeWorkspaceId === activeWorkspaceId && state.activeChannelId === activeChannelId
        ? { messageError: failure }
        : {}),
      messages: markOptimisticFailed(state.messages, tempTs),
      threadMessages: markOptimisticFailed(state.threadMessages, tempTs),
    }));
    return false;
  };
}
