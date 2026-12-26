import { runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppStore, SidebarSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

export type SidebarChannelActions = Pick<
  SidebarSlice,
  | "loadDrafts"
  | "saveDraft"
  | "markChannelRead"
  | "markAllChannelsRead"
  | "leaveChannel"
  | "joinChannel"
  | "openDmWithUser"
>;

export function createSidebarChannelActions(
  set: StoreSet,
  get: StoreGet,
): SidebarChannelActions {
  return {
    loadDrafts: async (workspaceId) => {
      await runAsyncAction({
        key: "sidebar:drafts",
        mode: "latest",
        timeoutMs: 10_000,
        onStart: () => {},
        task: () => tauriApi.listDrafts(workspaceId),
        onSuccess: (items) => {
          if (get().activeWorkspaceId !== workspaceId) return;
          const map: Record<string, string> = {};
          for (const item of items) {
            if (item.text.trim()) map[item.channelId] = item.text;
          }
          set({ drafts: map });
        },
        onError: () => {},
      });
    },

    saveDraft: async (channelId, text) => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      set((state) => {
        const next = { ...state.drafts };
        if (text.trim()) next[channelId] = text;
        else delete next[channelId];
        return { drafts: next };
      });
      await runAsyncAction({
        key: `sidebar:draft:${channelId}`,
        mode: "latest",
        timeoutMs: 10_000,
        onStart: () => {},
        task: () => tauriApi.saveDraft(wsId, channelId, text),
        onSuccess: () => {},
        onError: () => {},
      });
    },

    markChannelRead: async (channelId) => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      await runAsyncAction({
        key: `sidebar:read:${channelId}`,
        mode: "drop",
        timeoutMs: 15_000,
        onStart: () => {},
        task: () => tauriApi.markChannelRead(wsId, channelId),
        onSuccess: () => {
          if (get().activeWorkspaceId !== wsId) return;
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c.id === channelId ? { ...c, hasUnreads: false, mentionCount: 0 } : c,
            ),
          }));
        },
        onError: (err) => set({ messageError: err }),
      });
    },

    markAllChannelsRead: async () => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      const unreads = get().conversations.filter((c) => c.hasUnreads || c.mentionCount > 0);
      await Promise.all(unreads.map((c) => get().markChannelRead(c.id)));
    },

    leaveChannel: async (channelId, isDm) => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      await runAsyncAction({
        key: `sidebar:leave:${channelId}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.leaveChannel(wsId, channelId, isDm),
        onSuccess: () => {
          if (get().activeWorkspaceId !== wsId) return;
          set((state) => {
            const remaining = state.conversations.filter((c) => c.id !== channelId);
            const nextActive =
              state.activeChannelId === channelId
                ? (remaining[0]?.id ?? null)
                : state.activeChannelId;
            return { conversations: remaining, activeChannelId: nextActive };
          });
        },
        onError: (err) => set({ messageError: err }),
      });
    },

    joinChannel: async (channelId) => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      const res = await runAsyncAction({
        key: `sidebar:join:${channelId}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.joinChannel(wsId, channelId),
        onSuccess: (conv) => {
          if (get().activeWorkspaceId !== wsId) return;
          set((state) => ({
            browseChannelsOpen: false,
            conversations: state.conversations.some((c) => c.id === conv.id)
              ? state.conversations
              : [conv, ...state.conversations],
          }));
        },
        onError: (err) => set({ messageError: err }),
      });
      if (res.ok && res.data) {
        set({ railView: "home", homeSubView: "channel" });
        await get().selectChannel(res.data.id, true);
      }
    },

    openDmWithUser: async (userId) => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      const res = await runAsyncAction({
        key: `sidebar:open-dm:${userId}`,
        mode: "drop",
        timeoutMs: 20_000,
        onStart: () => {},
        task: () => tauriApi.openDm(wsId, userId),
        onSuccess: (conv) => {
          if (get().activeWorkspaceId !== wsId) return;
          set((state) => ({
            newDmOpen: false,
            conversations: state.conversations.some((c) => c.id === conv.id)
              ? state.conversations
              : [conv, ...state.conversations],
          }));
        },
        onError: (err) => set({ messageError: err }),
      });
      if (res.ok && res.data) {
        set({ railView: "home", homeSubView: "channel" });
        await get().selectChannel(res.data.id, true);
      }
    },
  };
}
