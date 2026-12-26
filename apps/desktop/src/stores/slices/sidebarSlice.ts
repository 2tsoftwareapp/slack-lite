import { runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { Message } from "@/types";
import type { AppSliceCreator, SidebarSlice } from "./types";

const MUTED_KEY = "slacklite:muted-channels";
const SAVED_KEY = "slacklite:saved-messages";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "");
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors.
  }
}

let navigatingHistory = false;

export const createSidebarSlice: AppSliceCreator<SidebarSlice> = (set, get) => ({
  railView: "home",
  homeSubView: "channel",
  unreadsOnly: false,
  mutedByWorkspace: readJson<Record<string, string[]>>(MUTED_KEY, {}),
  savedByWorkspace: readJson<Record<string, Message[]>>(SAVED_KEY, {}),
  navHistory: [],
  navIndex: -1,
  drafts: {},
  starringChannelIds: [],
  browseChannelsOpen: false,
  newDmOpen: false,

  setRailView: (railView) => {
    set({
      railView,
      activePanel: "messages",
      searchOpen: false,
      ...(railView === "home" ? {} : { homeSubView: "channel" }),
    });
    if (railView === "home") {
      const ch = get().activeChannelId;
      if (ch) get().pushNavHistory(ch);
    } else {
      get().pushNavHistory(`rail:${railView}`);
    }
  },

  setHomeSubView: (homeSubView) => {
    set({
      railView: "home",
      homeSubView,
      activePanel: "messages",
      searchOpen: false,
    });
    if (homeSubView === "channel") {
      const ch = get().activeChannelId;
      if (ch) get().pushNavHistory(ch);
    } else {
      get().pushNavHistory(`sub:${homeSubView}`);
    }
  },

  setUnreadsOnly: (unreadsOnly) => set({ unreadsOnly }),
  setBrowseChannelsOpen: (browseChannelsOpen) => set({ browseChannelsOpen }),
  setNewDmOpen: (newDmOpen) => set({ newDmOpen }),

  toggleMuteChannel: (channelId) => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    set((state) => {
      const current = state.mutedByWorkspace[wsId] ?? [];
      const nextList = current.includes(channelId)
        ? current.filter((id) => id !== channelId)
        : [...current, channelId];
      const next = { ...state.mutedByWorkspace, [wsId]: nextList };
      writeJson(MUTED_KEY, next);
      return { mutedByWorkspace: next };
    });
  },

  toggleSaveMessage: (message) => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    set((state) => {
      const list = state.savedByWorkspace[wsId] ?? [];
      const exists = list.some((m) => m.channelId === message.channelId && m.ts === message.ts);
      const nextList = exists
        ? list.filter((m) => !(m.channelId === message.channelId && m.ts === message.ts))
        : [message, ...list].slice(0, 100);
      const next = { ...state.savedByWorkspace, [wsId]: nextList };
      writeJson(SAVED_KEY, next);
      return { savedByWorkspace: next };
    });
  },

  pushNavHistory: (channelId) => {
    if (navigatingHistory) return;
    set((state) => {
      const current = state.navHistory[state.navIndex];
      if (current === channelId) return state;
      const truncated = state.navHistory.slice(0, state.navIndex + 1);
      const next = [...truncated, channelId].slice(-40);
      return { navHistory: next, navIndex: next.length - 1 };
    });
  },

  navBack: async () => {
    const { navHistory, navIndex } = get();
    if (navIndex <= 0) return;
    const target = navHistory[navIndex - 1];
    if (!target) return;
    set({ navIndex: navIndex - 1 });
    navigatingHistory = true;
    try {
      if (target.startsWith("panel:")) {
        get().setActivePanel(target.slice(6) as "messages" | "import" | "settings" | "monitor");
      } else if (target.startsWith("rail:")) {
        get().setRailView(target.slice(5) as "home" | "dms" | "activity" | "files");
      } else if (target.startsWith("sub:")) {
        get().setHomeSubView(
          target.slice(4) as "channel" | "unreads" | "threads" | "drafts" | "saved" | "directories",
        );
      } else {
        void get().selectChannel(target, false);
      }
    } finally {
      navigatingHistory = false;
    }
  },

  navForward: async () => {
    const { navHistory, navIndex } = get();
    if (navIndex < 0 || navIndex >= navHistory.length - 1) return;
    const target = navHistory[navIndex + 1];
    if (!target) return;
    set({ navIndex: navIndex + 1 });
    navigatingHistory = true;
    try {
      if (target.startsWith("panel:")) {
        get().setActivePanel(target.slice(6) as "messages" | "import" | "settings" | "monitor");
      } else if (target.startsWith("rail:")) {
        get().setRailView(target.slice(5) as "home" | "dms" | "activity" | "files");
      } else if (target.startsWith("sub:")) {
        get().setHomeSubView(
          target.slice(4) as "channel" | "unreads" | "threads" | "drafts" | "saved" | "directories",
        );
      } else {
        void get().selectChannel(target, false);
      }
    } finally {
      navigatingHistory = false;
    }
  },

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
            state.activeChannelId === channelId ? (remaining[0]?.id ?? null) : state.activeChannelId;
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
});
