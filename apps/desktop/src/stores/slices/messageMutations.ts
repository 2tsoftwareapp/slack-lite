import { runAsyncAction } from "@/lib/asyncState";
import { isNetworkCommandError, useOutboxStore } from "@/lib/outboxStore";
import { executeLiveSlashCommand } from "@/lib/slashCommands";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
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
        onError: (err, sendReq, meta) => {
          if (isNetworkCommandError(err)) {
            void useOutboxStore.getState().enqueue({
              workspaceId: activeWorkspaceId,
              channelId: activeChannelId,
              threadTs: threadTs ?? null,
              text: trimmed,
              lastError: err.message,
            });
            set({ sendReq, sendingMessage: meta.remainingInFlight > 0, messageError: null });
            return;
          }
          set({ sendReq, sendingMessage: meta.remainingInFlight > 0, messageError: err });
        },
      });

      if (result.ok) {
        void get().refreshMetrics();
        return true;
      }
      return isNetworkCommandError(result.error);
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
      const { activeWorkspaceId, activeChannelId, activeThreadTs, workspaces } = get();
      if (!activeWorkspaceId || !activeChannelId) return;

      const cleanName = name.replace(/^:+|:+$/g, "");
      const ownUserId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId ?? "__me__";
      const prevMessages = get().messages;
      const prevThread = get().threadMessages;

      const toggleList = (list: typeof prevMessages) =>
        list.map((m) => {
          if (m.ts !== ts) return m;
          const existing = m.reactions.find((r) => r.name === cleanName);
          if (!existing) {
            return {
              ...m,
              reactions: [...m.reactions, { name: cleanName, count: 1, users: [ownUserId] }],
            };
          }
          const already = existing.users.includes(ownUserId);
          const nextUsers = already
            ? existing.users.filter((u) => u !== ownUserId)
            : [...existing.users, ownUserId];
          const nextCount = already ? Math.max(0, existing.count - 1) : existing.count + 1;
          const nextReactions =
            nextCount === 0
              ? m.reactions.filter((r) => r.name !== cleanName)
              : m.reactions.map((r) =>
                  r.name === cleanName ? { ...r, count: nextCount, users: nextUsers } : r,
                );
          return { ...m, reactions: nextReactions };
        });

      set((state) => ({
        messages: toggleList(state.messages),
        threadMessages: toggleList(state.threadMessages),
      }));

      const result = await runAsyncAction({
        key: `messages:react:${ts}:${cleanName}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () => {},
        task: () => tauriApi.addReaction(activeWorkspaceId, activeChannelId, ts, cleanName),
        onSuccess: () => {},
        onError: (err) =>
          set({
            messages: prevMessages,
            threadMessages: prevThread,
            messageError: err,
          }),
      });
      if (
        result.ok &&
        get().activeWorkspaceId === activeWorkspaceId &&
        get().activeChannelId === activeChannelId
      ) {
        void get().selectChannel(activeChannelId, true);
        if (activeThreadTs && get().activeThreadTs === activeThreadTs) {
          void get().openThread(activeThreadTs);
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
