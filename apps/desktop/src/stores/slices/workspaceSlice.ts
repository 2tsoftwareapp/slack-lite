import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { clearImagePreviewCache } from "@/features/files/imagePreviewCache";
import { tauriApi } from "@/services/tauri";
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
      await get().validateActiveSession();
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
          conversations: [],
          conversationsReq: idleState(),
          loadingConversations: false,
          activeChannelId: null,
          navHistory: [],
          navIndex: -1,
          messages: [],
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
      await get().validateActiveSession();
      await get().loadConversations(workspaceId, false);
      void get().refreshMetrics();
    }
  },

  validateActiveSession: async () => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;

    await runAsyncAction({
      key: "session:validate",
      timeoutMs: 20_000,
      onStart: (validateSessionReq) => set({ validateSessionReq }),
      task: () => tauriApi.validateSession(wsId),
      onSuccess: (status, validateSessionReq) => {
        if (get().activeWorkspaceId !== wsId) return;
        set({ sessionStatus: status, validateSessionReq });
      },
      onError: (err, validateSessionReq) => {
        if (get().activeWorkspaceId !== wsId) return;
        set({
          validateSessionReq,
          sessionStatus: {
            health: "error",
            workspace: null,
            cookieExpiresAt: null,
            errorCode: err.code,
            message: err.message,
          },
        });
      },
    });
  },

  refreshActiveSession: async () => {
    const wsId = get().activeWorkspaceId;
    if (!wsId || get().refreshingSession) return;

    const result = await runAsyncAction({
      key: "session:refresh",
      mode: "drop",
      timeoutMs: 45_000,
      onStart: (refreshSessionReq) => set({ refreshSessionReq, refreshingSession: true }),
      task: () => tauriApi.refreshSession(wsId),
      onSuccess: (status, refreshSessionReq) =>
        set({ sessionStatus: status, refreshSessionReq, refreshingSession: false }),
      onError: (err, refreshSessionReq) =>
        set({
          refreshSessionReq,
          refreshingSession: false,
          sessionStatus: {
            health: "error",
            workspace: null,
            cookieExpiresAt: null,
            errorCode: err.code,
            message: err.message,
          },
        }),
    });

    if (result.ok && result.data?.health === "valid" && get().activeWorkspaceId === wsId) {
      void get().loadConversations(wsId, true);
    }
  },

  disconnectWorkspace: async (workspaceId) => {
    cancelAsyncActions("conversations", "messages", "messages:more", "thread", "search:local", "search:live");

    const result = await runAsyncAction({
      key: "workspace:disconnect",
      mode: "drop",
      timeoutMs: 20_000,
      onStart: () => {},
      task: async () => {
        await tauriApi.disconnectWorkspace(workspaceId);
        return tauriApi.listWorkspaces();
      },
      onSuccess: (workspaces) => {
        const next = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;
        set({
          workspaces,
          activeWorkspaceId: next?.id ?? null,
          conversations: [],
          activeChannelId: null,
          navHistory: [],
          navIndex: -1,
          messages: [],
          activeThreadTs: null,
          sessionStatus: null,
          activePanel: next ? "messages" : "import",
        });
      },
      onError: (err) => set({ messageError: err }),
    });

    if (result.ok) {
      const nextId = get().activeWorkspaceId;
      if (nextId) {
        await get().selectWorkspace(nextId);
      } else {
        await get().refreshBrowsers();
      }
      void get().refreshMetrics();
    }
  },

  refreshMetrics: async () => {
    try {
      const metrics = await tauriApi.getRuntimeMetrics();
      set({ metrics });
    } catch {
      // Metrics are only available inside the Tauri runtime.
    }
  },
});
