import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { clearImagePreviewCache } from "@/features/files/imagePreviewCache";
import { tauriApi } from "@/services/tauri";
import {
  getCachedChannelPage,
  getCachedConversations,
  pickPreferredChannelId,
} from "./channelCache";
import { createSessionValidationActions } from "./sessionValidationActions";
import type { AppSliceCreator, WorkspaceSlice } from "./types";

export const createWorkspaceSlice: AppSliceCreator<WorkspaceSlice> = (set, get) => ({
  bootstrapped: false,
  activePanel: "import",
  workspaces: [],
  activeWorkspaceId: null,
  sessionStatus: null,
  validateSessionReq: idleState(),
  refreshSessionReq: idleState(),
  refreshingSession: false,
  metrics: null,

  bootstrap: async () => {
    const result = await runAsyncAction({
      key: "workspace:bootstrap",
      mode: "drop",
      timeoutMs: 20_000,
      onStart: () => {},
      task: () => tauriApi.listWorkspaces(),
      onSuccess: (workspaces) => {
        const active = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;
        set({
          workspaces,
          activeWorkspaceId: active?.id ?? null,
          activePanel: active ? "messages" : "import",
          bootstrapped: true,
        });
      },
      onError: () => {
        set({ bootstrapped: true, activePanel: "import" });
      },
    });

    if (result.dropped) return;

    void get().refreshMetrics();
    const activeId = get().activeWorkspaceId;
    if (result.ok && activeId) {
      void get().validateActiveSession();
      await get().loadConversations(activeId, false);
    } else {
      await get().refreshBrowsers();
    }
  },

  setActivePanel: (panel) => {
    set({ activePanel: panel, importError: null });
    if (panel === "messages") {
      const ch = get().activeChannelId;
      if (ch) get().pushNavHistory(ch);
    } else {
      get().pushNavHistory(`panel:${panel}`);
    }
    if (panel === "import" && get().browsers.length === 0) {
      void get().refreshBrowsers();
    }
    if (panel === "settings") {
      void get().refreshMetrics();
    }
  },

  selectWorkspace: async (workspaceId) => {
    clearImagePreviewCache();
    cancelAsyncActions(
      "conversations",
      "messages",
      "messages:more",
      "thread",
      "search:local",
      "search:live",
      "session:validate",
    );

    const cachedConvs = getCachedConversations(workspaceId) ?? [];
    const cachedChannelId = pickPreferredChannelId(
      cachedConvs,
      get().lastChannelByWorkspace[workspaceId] ?? null,
    );
    const cachedPage = cachedChannelId
      ? getCachedChannelPage(workspaceId, cachedChannelId)
      : undefined;

    const result = await runAsyncAction({
      key: "workspace:select",
      mode: "latest",
      timeoutMs: 15_000,
      onStart: () =>
        set((state) => ({
          workspaces: state.workspaces.map((w) => ({
            ...w,
            isActive: w.id === workspaceId,
          })),
          activeWorkspaceId: workspaceId,
          activePanel: "messages",
          conversations: cachedConvs,
          conversationsReq: idleState(),
          loadingConversations: cachedConvs.length === 0,
          activeChannelId: cachedChannelId,
          navHistory: [],
          navIndex: -1,
          messages: cachedPage ? cachedPage.messages : [],
          messagesCursor: cachedPage ? cachedPage.nextCursor : null,
          messagesHasMore: cachedPage ? cachedPage.hasMore : false,
          messagesHasNewer: cachedPage ? Boolean(cachedPage.hasNewer) : false,
          messagesFromCache: Boolean(cachedPage),
          messagesReq: idleState(),
          loadMoreReq: idleState(),
          loadingMessages: false,
          activeThreadTs: null,
          threadMessages: [],
          threadReq: idleState(),
          loadingThread: false,
          searchInlineOpen: false,
          searchOpen: false,
          searchLocal: [],
          searchLive: [],
          searchLocalReq: idleState(),
          searchLiveReq: idleState(),
          focusMessageTs: null,
          highlightedMessageTs: null,
          highlightQuery: "",
          messageError: null,
        })),
      task: () => tauriApi.setActiveWorkspace(workspaceId),
      onSuccess: () => {},
      onError: (err) => set({ messageError: err }),
    });

    if (result.ok && get().activeWorkspaceId === workspaceId) {
      // Run session validation in parallel so sidebar conversations hydrate immediately from SQLite.
      void get().validateActiveSession();
      await get().loadConversations(workspaceId, false);
      void get().refreshMetrics();
    }
  },

  ...createSessionValidationActions(set, get),
});
