import { runAsyncAction } from "@/lib/asyncState";
import { isNetworkCommandError, useOutboxStore } from "@/lib/outboxStore";
import { executeLiveSlashCommand } from "@/lib/slashCommands";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import { patchCachedChannelMessages } from "./messagingSlice";
import {
  createOptimisticMessage,
  markOptimisticFailed,
  reconcileOptimisticSuccess,
  removeOptimisticMessage,
  toggleReactionInList,
} from "./optimisticMessage";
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
      let trimmed = text.trim();
      if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;

      if (trimmed.startsWith("/")) {
        try {
          const patchConv = (patch: { topic?: string | null; purpose?: string | null }) =>
            set((s) => ({
              conversations: s.conversations.map((c) => (c.id === activeChannelId ? { ...c, ...patch } : c)),
            }));
          const outcome = await executeLiveSlashCommand(trimmed, activeWorkspaceId, activeChannelId, get(), patchConv);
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

      const optimistic = createOptimisticMessage(get(), activeWorkspaceId, activeChannelId, trimmed, threadTs);
      const tempTs = optimistic.ts;
      set((state) => ({
        messageError: null,
        ...(threadTs
          ? state.activeThreadTs === threadTs
            ? { threadMessages: [...state.threadMessages, optimistic] }
            : {}
          : { messages: [...state.messages, optimistic] }),
      }));

      const sendKey = threadTs ? `messages:send:thread:${threadTs}` : `messages:send:${activeChannelId}`;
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
    },

    editMessage: async (ts, text) => {
      const { activeWorkspaceId, activeChannelId, messages: prevMessages, threadMessages: prevThread } = get();
      const trimmed = text.trim();
      if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;
      const patch = (list: typeof prevMessages, nextText: string, editedTs: string) =>
        list.map((m) => (m.ts === ts ? { ...m, text: nextText, editedTs } : m));
      const apply = (nextText: string, editedTs: string) => {
        patchCachedChannelMessages(activeWorkspaceId, activeChannelId, (l) => patch(l, nextText, editedTs));
        if (get().activeWorkspaceId !== activeWorkspaceId || get().activeChannelId !== activeChannelId) return;
        set((s) => ({ messages: patch(s.messages, nextText, editedTs), threadMessages: patch(s.threadMessages, nextText, editedTs) }));
      };
      apply(trimmed, ts);
      const result = await runAsyncAction({
        key: `messages:edit:${ts}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.editMessage(activeWorkspaceId, activeChannelId, ts, trimmed),
        onSuccess: (updated) => apply(updated.text || trimmed, updated.editedTs ?? ts),
        onError: (err) => {
          patchCachedChannelMessages(activeWorkspaceId, activeChannelId, () => prevMessages);
          set({ messages: prevMessages, threadMessages: prevThread, messageError: err });
        },
      });
      return result.ok;
    },

    deleteMessage: async (ts) => {
      const { activeWorkspaceId, activeChannelId, messages: prevMessages, threadMessages: prevThread } = get();
      if (!activeWorkspaceId || !activeChannelId) return;
      const localOpt =
        prevMessages.find((m) => m.ts === ts && m.optimisticStatus) ??
        prevThread.find((m) => m.ts === ts && m.optimisticStatus);
      if (localOpt) {
        set((state) => ({
          messages: removeOptimisticMessage(state.messages, ts),
          threadMessages: removeOptimisticMessage(state.threadMessages, ts),
        }));
        return;
      }

      // Optimistically remove the message in-place without reloading or changing channels.
      set((state) => ({
        messages: state.messages.filter((m) => m.ts !== ts),
        threadMessages: state.threadMessages.filter((m) => m.ts !== ts),
      }));
      patchCachedChannelMessages(activeWorkspaceId, activeChannelId, (list) => list.filter((m) => m.ts !== ts));

      await runAsyncAction({
        key: `messages:delete:${ts}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.deleteMessage(activeWorkspaceId, activeChannelId, ts),
        onSuccess: () => {},
        onError: (err) => {
          patchCachedChannelMessages(activeWorkspaceId, activeChannelId, () => prevMessages);
          set({ messages: prevMessages, threadMessages: prevThread, messageError: err });
        },
      });
    },

    addReaction: async (ts, name) => {
      const { activeWorkspaceId, activeChannelId, activeThreadTs, workspaces } = get();
      if (!activeWorkspaceId || !activeChannelId) return;

      const cleanName = name.replace(/^:+|:+$/g, "");
      const ownUserId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId ?? "__me__";
      const prevMessages = get().messages;
      const prevThread = get().threadMessages;

      set((state) => ({
        messages: toggleReactionInList(state.messages, ts, cleanName, ownUserId),
        threadMessages: toggleReactionInList(state.threadMessages, ts, cleanName, ownUserId),
      }));

      const result = await runAsyncAction({
        key: `messages:react:${ts}:${cleanName}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () => {},
        task: () => tauriApi.addReaction(activeWorkspaceId, activeChannelId, ts, cleanName),
        onSuccess: () => {},
        onError: (err) => set({ messages: prevMessages, threadMessages: prevThread, messageError: err }),
      });
      if (result.ok && get().activeWorkspaceId === activeWorkspaceId && get().activeChannelId === activeChannelId) {
        void get().selectChannel(activeChannelId, true);
        if (activeThreadTs && get().activeThreadTs === activeThreadTs) void get().openThread(activeThreadTs);
      }
    },

    toggleStarConversation: async (channelId, starred) => {
      const { activeWorkspaceId } = get();
      if (!activeWorkspaceId) return;
      const done = (err?: import("@/types").CommandError) =>
        set((s) => ({
          starringChannelIds: s.starringChannelIds.filter((id) => id !== channelId),
          ...(err
            ? { messageError: err }
            : {
                conversations: s.conversations.map((c) =>
                  c.id === channelId ? { ...c, sectionName: starred ? "Starred" : null } : c,
                ),
              }),
        }));

      await runAsyncAction({
        key: `conversations:star:${channelId}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () =>
          set((s) => ({
            starringChannelIds: s.starringChannelIds.includes(channelId)
              ? s.starringChannelIds
              : [...s.starringChannelIds, channelId],
          })),
        task: () => tauriApi.setChannelStarred(activeWorkspaceId, channelId, starred),
        onSuccess: () => { if (get().activeWorkspaceId === activeWorkspaceId) done(); },
        onError: (err) => done(err),
      });
    },
  };
}
