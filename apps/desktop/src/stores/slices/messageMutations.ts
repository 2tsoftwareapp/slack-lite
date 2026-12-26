import { runAsyncAction, runOptimisticMutation } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import { patchCachedChannelMessages } from "./channelCache";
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
      const { activeWorkspaceId: wsId, activeChannelId: chId } = get();
      const trimmed = text.trim();
      if (!wsId || !chId || !trimmed) return false;

      const patch = (list: AppStore["messages"], nextText: string, editedTs: string) =>
        list.map((m) => (m.ts === ts ? { ...m, text: nextText, editedTs } : m));
      const apply = (nextText: string, editedTs: string) => {
        patchCachedChannelMessages(wsId, chId, (l) => patch(l, nextText, editedTs));
        if (get().activeWorkspaceId !== wsId || get().activeChannelId !== chId) return;
        set((s) => ({
          messages: patch(s.messages, nextText, editedTs),
          threadMessages: patch(s.threadMessages, nextText, editedTs),
        }));
      };

      return runOptimisticMutation({
        key: `messages:edit:${ts}`,
        snapshot: () => ({ messages: get().messages, threadMessages: get().threadMessages }),
        applyOptimistic: () => apply(trimmed, ts),
        task: () => tauriApi.editMessage(wsId, chId, ts, trimmed),
        onSuccess: (updated) => apply(updated.text || trimmed, updated.editedTs ?? ts),
        onRollback: (prev, err) => {
          patchCachedChannelMessages(wsId, chId, () => prev.messages);
          set({ ...prev, messageError: err });
        },
      });
    },

    deleteMessage: async (ts) => {
      const { activeWorkspaceId: wsId, activeChannelId: chId, messages, threadMessages } = get();
      if (!wsId || !chId) return;
      const localOpt =
        messages.find((m) => m.ts === ts && m.optimisticStatus) ??
        threadMessages.find((m) => m.ts === ts && m.optimisticStatus);
      if (localOpt) {
        set((s) => ({
          messages: removeOptimisticMessage(s.messages, ts),
          threadMessages: removeOptimisticMessage(s.threadMessages, ts),
        }));
        return;
      }

      await runOptimisticMutation({
        key: `messages:delete:${ts}`,
        snapshot: () => ({ messages: get().messages, threadMessages: get().threadMessages }),
        applyOptimistic: () => {
          set((s) => ({
            messages: s.messages.filter((m) => m.ts !== ts),
            threadMessages: s.threadMessages.filter((m) => m.ts !== ts),
          }));
          patchCachedChannelMessages(wsId, chId, (l) => l.filter((m) => m.ts !== ts));
        },
        task: () => tauriApi.deleteMessage(wsId, chId, ts),
        onRollback: (prev, err) => {
          patchCachedChannelMessages(wsId, chId, () => prev.messages);
          set({ ...prev, messageError: err });
        },
      });
    },

    addReaction: async (ts, name) => {
      const { activeWorkspaceId: wsId, activeChannelId: chId, activeThreadTs, workspaces } = get();
      if (!wsId || !chId) return;
      const cleanName = name.replace(/^:+|:+$/g, "");
      const ownUserId = workspaces.find((w) => w.id === wsId)?.userId ?? "__me__";

      const ok = await runOptimisticMutation({
        key: `messages:react:${ts}:${cleanName}`,
        timeoutMs: 15_000,
        snapshot: () => ({ messages: get().messages, threadMessages: get().threadMessages }),
        applyOptimistic: () =>
          set((s) => ({
            messages: toggleReactionInList(s.messages, ts, cleanName, ownUserId),
            threadMessages: toggleReactionInList(s.threadMessages, ts, cleanName, ownUserId),
          })),
        task: () => tauriApi.addReaction(wsId, chId, ts, cleanName),
        onRollback: (prev, err) => set({ ...prev, messageError: err }),
      });
      if (ok && get().activeWorkspaceId === wsId && get().activeChannelId === chId) {
        void get().selectChannel(chId, true);
        if (activeThreadTs && get().activeThreadTs === activeThreadTs) void get().openThread(activeThreadTs);
      }
    },

    toggleStarConversation: async (channelId, starred) => {
      const { activeWorkspaceId: wsId } = get();
      if (!wsId) return;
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
        task: () => tauriApi.setChannelStarred(wsId, channelId, starred),
        onSuccess: () => {
          if (get().activeWorkspaceId !== wsId) return;
          set((s) => ({
            starringChannelIds: s.starringChannelIds.filter((id) => id !== channelId),
            conversations: s.conversations.map((c) =>
              c.id === channelId ? { ...c, sectionName: starred ? "Starred" : null } : c,
            ),
          }));
        },
        onError: (err) =>
          set((s) => ({
            starringChannelIds: s.starringChannelIds.filter((id) => id !== channelId),
            messageError: err,
          })),
      });
    },
  };
}
