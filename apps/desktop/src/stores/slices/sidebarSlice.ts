import type { Message } from "@/types";
import { createSidebarChannelActions } from "./sidebarChannelActions";
import { createSidebarNavActions } from "./sidebarNavActions";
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

  ...createSidebarNavActions(set, get),
  ...createSidebarChannelActions(set, get),
});
