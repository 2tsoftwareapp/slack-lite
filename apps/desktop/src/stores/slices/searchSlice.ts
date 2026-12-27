import { cancelAsyncActions, idleState, loadingState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import { createJumpToDateAction, createOpenSearchHitAction } from "./searchJumpAction";
import type { AppSliceCreator, SearchSlice } from "./types";

const SEARCH_KEYS = ["search:local", "search:live"] as const;
const LIVE_DEBOUNCE_MS = 350;
const MAX_RECENT_PLACES = 8;

let liveTimer: ReturnType<typeof setTimeout> | null = null;

const clearedResults = {
  searchLocal: [],
  searchLive: [],
  searchLocalReq: idleState(),
  searchLiveReq: idleState(),
};

export const createSearchSlice: AppSliceCreator<SearchSlice> = (set, get) => {
  const clearLiveTimer = () => {
    if (liveTimer) clearTimeout(liveTimer);
    liveTimer = null;
  };

  const stillCurrent = (workspaceId: string, query: string) =>
    get().activeWorkspaceId === workspaceId && get().searchQuery.trim() === query;

  const runLocal = (workspaceId: string, query: string) =>
    runAsyncAction({
      key: "search:local",
      mode: "latest",
      timeoutMs: 10_000,
      onStart: (searchLocalReq) => set({ searchLocalReq }),
      task: () => tauriApi.searchLocalMessages(workspaceId, query),
      onSuccess: (searchLocal, searchLocalReq) => {
        if (stillCurrent(workspaceId, query)) set({ searchLocal, searchLocalReq });
      },
      onError: (_err, searchLocalReq) => {
        if (stillCurrent(workspaceId, query)) set({ searchLocal: [], searchLocalReq });
      },
    });

  const runLive = (workspaceId: string, query: string) =>
    runAsyncAction({
      key: "search:live",
      mode: "latest",
      timeoutMs: 25_000,
      onStart: (searchLiveReq) => set({ searchLiveReq }),
      task: () => tauriApi.searchMessages(workspaceId, query),
      onSuccess: (searchLive, searchLiveReq) => {
        if (stillCurrent(workspaceId, query)) set({ searchLive, searchLiveReq });
      },
      onError: (_err, searchLiveReq) => {
        if (stillCurrent(workspaceId, query)) set({ searchLive: [], searchLiveReq });
      },
    });

  return {
    searchInlineOpen: false,
    searchOpen: false,
    searchQuery: "",
    searchScope: "all",
    ...clearedResults,
    focusMessageTs: null,
    highlightedMessageTs: null,
    highlightQuery: "",
    recentPlaces: {},

    setSearchInlineOpen: (open) => {
      set({ searchInlineOpen: open });
      if (open && get().searchQuery.trim() && get().activeWorkspaceId) {
        const wsId = get().activeWorkspaceId!;
        const q = get().searchQuery.trim();
        if (get().searchLocal.length === 0 && get().searchLive.length === 0) {
          void runLocal(wsId, q);
        }
      }
    },

    setSearchOpen: (open) => {
      if (!open) {
        clearLiveTimer();
        cancelAsyncActions(...SEARCH_KEYS);
        set({ searchOpen: false, searchQuery: "", ...clearedResults });
        return;
      }
      set({ searchOpen: true, searchInlineOpen: false });
    },

    setSearchScope: (searchScope) => set({ searchScope }),
    clearFocusMessage: () => set({ focusMessageTs: null }),

    typeSearch: (text) => {
      const workspaceId = get().activeWorkspaceId;
      const query = text.trim();
      clearLiveTimer();
      cancelAsyncActions(...SEARCH_KEYS);
      if (!workspaceId || !query) {
        set({ searchQuery: text, ...clearedResults });
        return;
      }
      set({ ...clearedResults, searchQuery: text, searchLiveReq: loadingState() });
      // Local SQLite/FTS answers on every keystroke; official Slack waits for a typing pause.
      void runLocal(workspaceId, query);
      liveTimer = setTimeout(() => {
        liveTimer = null;
        if (stillCurrent(workspaceId, query)) void runLive(workspaceId, query);
      }, LIVE_DEBOUNCE_MS);
    },

    runSearch: async (text) => {
      const workspaceId = get().activeWorkspaceId;
      const query = text.trim();
      clearLiveTimer();
      if (!workspaceId || !query) {
        cancelAsyncActions(...SEARCH_KEYS);
        set({ searchQuery: text, ...clearedResults });
        return;
      }
      if (query === get().searchQuery.trim()) set({ searchQuery: text });
      else set({ searchQuery: text, ...clearedResults });
      await Promise.all([runLocal(workspaceId, query), runLive(workspaceId, query)]);
    },

    showSearchResults: () => {
      const query = get().searchQuery;
      if (!query.trim()) return;
      set({ searchOpen: true, searchInlineOpen: false, activePanel: "messages" });
      void get().runSearch(query);
    },

    trackRecentPlace: (channelId) => {
      const workspaceId = get().activeWorkspaceId;
      if (!workspaceId) return;
      set((state) => ({
        recentPlaces: {
          ...state.recentPlaces,
          [workspaceId]: [
            channelId,
            ...(state.recentPlaces[workspaceId] ?? []).filter((id) => id !== channelId),
          ].slice(0, MAX_RECENT_PLACES),
        },
      }));
    },

    openPlace: async (channelId) => {
      set({
        searchInlineOpen: false,
        searchOpen: false,
        highlightedMessageTs: null,
        highlightQuery: "",
        activePanel: "messages",
      });
      await get().selectChannel(channelId, false);
    },

    openSearchHit: createOpenSearchHitAction(set, get),
    jumpToDate: createJumpToDateAction(set, get),
  };
};
