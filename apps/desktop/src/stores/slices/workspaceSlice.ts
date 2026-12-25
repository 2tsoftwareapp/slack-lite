import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type { AppSliceCreator, WorkspaceSlice } from "./types";

export const createWorkspaceSlice: AppSliceCreator<WorkspaceSlice> = (set, get) => ({
  bootstrapped: false,
  activePanel: "import",
  workspaces: [],
  activeWorkspaceId: null,
  sessionStatus: null,
  refreshingSession: false,
  metrics: null,

  bootstrap: async () => {
    try {
      const workspaces = await tauriApi.listWorkspaces();
      const active = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;

      set({
        workspaces,
        activeWorkspaceId: active?.id ?? null,
        activePanel: active ? "messages" : "import",
        bootstrapped: true,
      });

      void get().refreshMetrics();

      if (active) {
        await get().validateActiveSession();
        await get().loadConversations(active.id, false);
      } else {
        await get().refreshBrowsers();
      }
    } catch {
      set({ bootstrapped: true, activePanel: "import" });
      await get().refreshBrowsers();
    }
  },

  setActivePanel: (panel) => {
    set({ activePanel: panel, importError: null });
    if (panel === "import" && get().browsers.length === 0) {
      void get().refreshBrowsers();
    }
    if (panel === "settings") {
      void get().refreshMetrics();
    }
  },

  selectWorkspace: async (workspaceId) => {
    try {
      await tauriApi.setActiveWorkspace(workspaceId);
      set((state) => ({
        workspaces: state.workspaces.map((w) => ({
          ...w,
          isActive: w.id === workspaceId,
        })),
        activeWorkspaceId: workspaceId,
        activePanel: "messages",
        conversations: [],
        activeChannelId: null,
        messages: [],
        activeThreadTs: null,
        messageError: null,
      }));
      await get().validateActiveSession();
      await get().loadConversations(workspaceId, false);
      void get().refreshMetrics();
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
    }
  },

  validateActiveSession: async () => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    try {
      const status = await tauriApi.validateSession(wsId);
      set({ sessionStatus: status });
    } catch (err) {
      const normalized = normalizeCommandError(err);
      set({
        sessionStatus: {
          health: "error",
          workspace: null,
          cookieExpiresAt: null,
          errorCode: normalized.code,
          message: normalized.message,
        },
      });
    }
  },

  refreshActiveSession: async () => {
    const wsId = get().activeWorkspaceId;
    if (!wsId || get().refreshingSession) return;
    set({ refreshingSession: true });
    try {
      const status = await tauriApi.refreshSession(wsId);
      set({ sessionStatus: status, refreshingSession: false });
      if (status.health === "valid") {
        void get().loadConversations(wsId, true);
      }
    } catch (err) {
      const normalized = normalizeCommandError(err);
      set({
        refreshingSession: false,
        sessionStatus: {
          health: "error",
          workspace: null,
          cookieExpiresAt: null,
          errorCode: normalized.code,
          message: normalized.message,
        },
      });
    } finally {
      if (get().refreshingSession) {
        set({ refreshingSession: false });
      }
    }
  },

  disconnectWorkspace: async (workspaceId) => {
    try {
      await tauriApi.disconnectWorkspace(workspaceId);
      const workspaces = await tauriApi.listWorkspaces();
      const next = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;
      set({
        workspaces,
        activeWorkspaceId: next?.id ?? null,
        conversations: [],
        activeChannelId: null,
        messages: [],
        activeThreadTs: null,
        sessionStatus: null,
        activePanel: next ? "messages" : "import",
      });
      if (next) {
        await get().selectWorkspace(next.id);
      } else {
        await get().refreshBrowsers();
      }
      void get().refreshMetrics();
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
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
