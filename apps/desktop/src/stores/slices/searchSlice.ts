import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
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
      onError: (_err, searchLocalReq) => set({ searchLocalReq }),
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
      onError: (_err, searchLiveReq) => set({ searchLiveReq }),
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
      set({ searchQuery: text });
      if (!workspaceId || !query) {
        cancelAsyncActions(...SEARCH_KEYS);
        set({ ...clearedResults });
        return;
      }
      // Local SQLite/FTS answers on every keystroke; official Slack waits for a typing pause.
      void runLocal(workspaceId, query);
      set({ searchLive: [] });
      liveTimer = setTimeout(() => void runLive(workspaceId, query), LIVE_DEBOUNCE_MS);
    },

    runSearch: async (text) => {
      const workspaceId = get().activeWorkspaceId;
      const query = text.trim();
      clearLiveTimer();
      set({ searchQuery: text });
      if (!workspaceId || !query) return;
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

    /**
     * Jumps directly to a message from search by loading a centered window around `ts`
     * (`get_messages_around`) — instant even in huge channels or >90-day local archive.
     */
    openSearchHit: async (channelId, ts, threadTs) => {
      const workspaceId = get().activeWorkspaceId;
      if (!workspaceId) return;
      const highlightQuery = get().searchQuery.trim();
      const targetTs = threadTs && threadTs !== ts ? threadTs : ts;
      const alreadyLoaded =
        get().activeChannelId === channelId && get().messages.some((m) => m.ts === targetTs);

      if (alreadyLoaded) {
        set({
          searchInlineOpen: false,
          searchOpen: false,
          activePanel: "messages",
          highlightedMessageTs: ts,
          highlightQuery,
          focusMessageTs: targetTs,
        });
        if (threadTs && threadTs !== ts) {
          void get().openThread(threadTs);
        }
        return;
      }

      cancelAsyncActions("messages:more", "thread");
      get().trackRecentPlace(channelId);

      const result = await runAsyncAction({
        key: "messages",
        mode: "latest",
        timeoutMs: 25_000,
        onStart: (messagesReq) =>
          set((state) => ({
            searchInlineOpen: false,
            searchOpen: false,
            activePanel: "messages",
            activeChannelId: channelId,
            lastChannelByWorkspace: { ...state.lastChannelByWorkspace, [workspaceId]: channelId },
            messages: [],
            messagesCursor: null,
            messagesHasMore: false,
            messagesHasNewer: false,
            loadMoreReq: idleState(),
            activeThreadTs: null,
            threadMessages: [],
            threadReq: idleState(),
            loadingThread: false,
            messagesReq,
            loadingMessages: true,
            messageError: null,
            highlightedMessageTs: ts,
            highlightQuery,
          })),
        task: () => tauriApi.getMessagesAround(workspaceId, channelId, targetTs, 50),
        onSuccess: (page, messagesReq) => {
          if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) {
            return;
          }
          set({
            messages: page.messages,
            messagesCursor: page.nextCursor,
            messagesHasMore: page.hasMore,
            messagesHasNewer: Boolean(page.hasNewer),
            messagesFromCache: page.fromCache,
            messagesReq,
            loadingMessages: false,
            highlightedMessageTs: ts,
            highlightQuery,
            focusMessageTs: targetTs,
          });
        },
        onError: (err, messagesReq) => {
          if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) {
            return;
          }
          set({ messagesReq, loadingMessages: false, messageError: err });
        },
      });

      if (result.ok && threadTs && threadTs !== ts && get().activeChannelId === channelId) {
        void get().openThread(threadTs);
      }
    },
  };
};
