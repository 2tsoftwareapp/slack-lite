import { runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import { patchCachedChannelMessages } from "./messagingSlice";
import { removeOptimisticMessage, toggleReactionInList } from "./optimisticMessage";
import { createSendMessageAction } from "./sendMessageAction";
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
    sendMessage: createSendMessageAction(set, get),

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
