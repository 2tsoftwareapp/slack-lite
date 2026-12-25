import { runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppStore, MessagingSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

export type MessageMutationActions = Pick<
  MessagingSlice,
  "sendMessage" | "editMessage" | "deleteMessage" | "addReaction" | "toggleStarConversation"
>;

export function createMessageMutations(set: StoreSet, get: StoreGet): MessageMutationActions {
  return {
    sendMessage: async (text, threadTs) => {
      const { activeWorkspaceId, activeChannelId } = get();
      const trimmed = text.trim();
      if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;

      const sendKey = threadTs
        ? `messages:send:thread:${threadTs}`
        : `messages:send:${activeChannelId}`;
      const result = await runAsyncAction({
        key: sendKey,
        mode: "queue",
        timeoutMs: 25_000,
        onStart: (sendReq) => set({ sendReq, sendingMessage: true, messageError: null }),
        task: () => tauriApi.sendMessage(activeWorkspaceId, activeChannelId, trimmed, threadTs),
        onSuccess: (created, sendReq, meta) =>
          set((state) => {
            const sameChannel =
              state.activeWorkspaceId === activeWorkspaceId &&
              state.activeChannelId === activeChannelId;
            const stillSending = meta.remainingInFlight > 0;
            if (!sameChannel) return { sendReq, sendingMessage: stillSending };
            return {
              sendReq,
              sendingMessage: stillSending,
              ...(threadTs
                ? state.activeThreadTs === threadTs
                  ? { threadMessages: [...state.threadMessages, created] }
                  : {}
                : { messages: [...state.messages, created] }),
            };
          }),
        onError: (err, sendReq, meta) =>
          set({ sendReq, sendingMessage: meta.remainingInFlight > 0, messageError: err }),
      });

      if (result.ok) void get().refreshMetrics();
      return result.ok;
    },

    editMessage: async (ts, text) => {
      const { activeWorkspaceId, activeChannelId } = get();
      const trimmed = text.trim();
      if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;

      const result = await runAsyncAction({
        key: `messages:edit:${ts}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.editMessage(activeWorkspaceId, activeChannelId, ts, trimmed),
        onSuccess: (updated) => {
          if (
            get().activeWorkspaceId !== activeWorkspaceId ||
            get().activeChannelId !== activeChannelId
          ) {
            return;
          }
          set((state) => ({
            messages: state.messages.map((m) =>
              m.ts === ts ? { ...m, text: updated.text, editedTs: updated.editedTs ?? ts } : m,
            ),
          }));
        },
        onError: (err) => set({ messageError: err }),
      });
      return result.ok;
    },

    deleteMessage: async (ts) => {
      const { activeWorkspaceId, activeChannelId } = get();
      if (!activeWorkspaceId || !activeChannelId) return;

      await runAsyncAction({
        key: `messages:delete:${ts}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.deleteMessage(activeWorkspaceId, activeChannelId, ts),
        onSuccess: () => {
          if (
            get().activeWorkspaceId !== activeWorkspaceId ||
            get().activeChannelId !== activeChannelId
          ) {
            return;
          }
          set((state) => ({ messages: state.messages.filter((m) => m.ts !== ts) }));
        },
        onError: (err) => set({ messageError: err }),
      });
    },

    addReaction: async (ts, name) => {
      const { activeWorkspaceId, activeChannelId, activeThreadTs } = get();
      if (!activeWorkspaceId || !activeChannelId) return;

      const result = await runAsyncAction({
        key: `messages:react:${ts}:${name}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () => {},
        task: () => tauriApi.addReaction(activeWorkspaceId, activeChannelId, ts, name),
        onSuccess: () => {},
        onError: (err) => set({ messageError: err }),
      });
      if (
        result.ok &&
        get().activeWorkspaceId === activeWorkspaceId &&
        get().activeChannelId === activeChannelId
      ) {
        await get().selectChannel(activeChannelId, true);
        if (activeThreadTs && get().activeThreadTs === activeThreadTs) {
          await get().openThread(activeThreadTs);
        }
      }
    },

    toggleStarConversation: async (channelId, starred) => {
      const { activeWorkspaceId } = get();
      if (!activeWorkspaceId) return;

      await runAsyncAction({
        key: `conversations:star:${channelId}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () =>
          set((state) => ({
            starringChannelIds: state.starringChannelIds.includes(channelId)
              ? state.starringChannelIds
              : [...state.starringChannelIds, channelId],
          })),
        task: () => tauriApi.setChannelStarred(activeWorkspaceId, channelId, starred),
        onSuccess: () => {
          if (get().activeWorkspaceId !== activeWorkspaceId) return;
          set((state) => ({
            starringChannelIds: state.starringChannelIds.filter((id) => id !== channelId),
            conversations: state.conversations.map((c) =>
              c.id === channelId ? { ...c, sectionName: starred ? "Starred" : null } : c,
            ),
          }));
        },
        onError: (err) =>
          set((state) => ({
            starringChannelIds: state.starringChannelIds.filter((id) => id !== channelId),
            messageError: err,
          })),
      });
    },
  };
}
