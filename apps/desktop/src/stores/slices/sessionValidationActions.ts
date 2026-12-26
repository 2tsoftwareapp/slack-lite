import { cancelAsyncActions, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppStore, WorkspaceSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

export type SessionValidationActions = Pick<
  WorkspaceSlice,
  "validateActiveSession" | "refreshActiveSession" | "disconnectWorkspace" | "refreshMetrics"
>;

export function createSessionValidationActions(
  set: StoreSet,
  get: StoreGet,
): SessionValidationActions {
  return {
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
      cancelAsyncActions(
        "conversations",
        "messages",
        "messages:more",
        "thread",
        "search:local",
        "search:live",
      );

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
        if (nextId) await get().selectWorkspace(nextId);
        else await get().refreshBrowsers();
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
  };
}
