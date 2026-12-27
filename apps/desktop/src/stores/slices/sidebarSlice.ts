import { useLaterStore } from "@/lib/laterStore";
import { tauriApi } from "@/services/tauri";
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
  sidebarCollapsed: false,
  editMessageRequestTs: null,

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
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  requestEditMessage: (editMessageRequestTs) => set({ editMessageRequestTs }),

  toggleMuteChannel: (channelId) => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    set((draft) => {
      const list = (draft.mutedByWorkspace[wsId] ??= []);
      const idx = list.indexOf(channelId);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(channelId);
    });
    writeJson(MUTED_KEY, get().mutedByWorkspace);
  },

  toggleSaveMessage: (message) => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    let removed = false;
    set((draft) => {
      const list = (draft.savedByWorkspace[wsId] ??= []);
      const idx = list.findIndex((m) => m.channelId === message.channelId && m.ts === message.ts);
      if (idx >= 0) {
        list.splice(idx, 1);
        removed = true;
      } else {
        list.unshift(message);
        if (list.length > 100) list.length = 100;
      }
    });
    writeJson(SAVED_KEY, get().savedByWorkspace);
    useLaterStore
      .getState()
      .patchItem(
        wsId,
        message.channelId,
        message.ts,
        removed ? { deleted: true } : { deleted: false, state: "in_progress" },
      );
    void tauriApi
      .updateSavedLater(wsId, message.channelId, message.ts, removed ? "delete" : "save")
      .catch(() => {});
  },

  ...createSidebarNavActions(set, get),
  ...createSidebarChannelActions(set, get),
});
