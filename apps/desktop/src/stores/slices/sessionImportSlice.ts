import { idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppSliceCreator, SessionImportSlice } from "./types";

export const createSessionImportSlice: AppSliceCreator<SessionImportSlice> = (set, get) => ({
  browsers: [],
  selectedBrowserId: null,
  profiles: [],
  selectedProfileDir: null,
  browsersReq: idleState(),
  profilesReq: idleState(),
  importReq: idleState(),
  loadingBrowsers: false,
  loadingProfiles: false,
  importing: false,
  webviewLoginPending: false,
  externalLoginPending: false,
  importError: null,

  refreshBrowsers: async () => {
    const result = await runAsyncAction({
      key: "import:browsers",
      onStart: (browsersReq) => set({ browsersReq, loadingBrowsers: true, importError: null }),
      task: () => tauriApi.detectBrowsers(),
      onSuccess: (browsers, browsersReq) => {
        const nextId = browsers[0]?.id ?? null;
        set({
          browsers,
          selectedBrowserId: nextId,
          browsersReq,
          loadingBrowsers: false,
          ...(nextId ? {} : { profiles: [], selectedProfileDir: null }),
        });
      },
      onError: (err, browsersReq) =>
        set({ browsersReq, loadingBrowsers: false, importError: err }),
    });

    if (result.ok && result.data?.[0]?.id) {
      await get().selectBrowser(result.data[0].id);
    }
  },

  selectBrowser: async (browserId) => {
    await runAsyncAction({
      key: "import:profiles",
      onStart: (profilesReq) =>
        set({
          selectedBrowserId: browserId,
          profilesReq,
          loadingProfiles: true,
          profiles: [],
          selectedProfileDir: null,
          importError: null,
        }),
      task: () => tauriApi.listBrowserProfiles(browserId),
      onSuccess: (profiles, profilesReq) => {
        const preferred =
          profiles.find((p) => (p.slackCookieCount ?? 0) > 0) ??
          profiles.find((p) => p.isLastUsed) ??
          profiles[0] ??
          null;
        set({
          profiles,
          selectedProfileDir: preferred?.dir ?? null,
          profilesReq,
          loadingProfiles: false,
        });
      },
      onError: (err, profilesReq) =>
        set({ profilesReq, loadingProfiles: false, importError: err }),
    });
  },

  selectProfile: (profileDir) => set({ selectedProfileDir: profileDir, importError: null }),

  importSelectedProfile: async (consentGranted) => {
    const { selectedBrowserId, selectedProfileDir } = get();
    if (!selectedBrowserId || !selectedProfileDir) return;

    const result = await runAsyncAction({
      key: "import:session",
      mode: "drop",
      timeoutMs: 45_000,
      onStart: (importReq) => set({ importReq, importing: true, importError: null }),
      task: () => tauriApi.importSession(selectedBrowserId, selectedProfileDir, consentGranted),
      onSuccess: (_res, importReq) => set({ importReq }),
      onError: (err, importReq) => set({ importReq, importing: false, importError: err }),
    });

    if (result.ok && result.data) {
      await get().handleWebviewImported(result.data);
    }
  },

  startWebviewLogin: async (workspaceUrl?: string | null) => {
    set({ webviewLoginPending: true, importError: null });
    await runAsyncAction({
      key: "import:webview",
      onStart: () => {},
      task: () => tauriApi.startWebviewLogin(workspaceUrl),
      onSuccess: () => {},
      onError: (err) => set({ webviewLoginPending: false, importError: err }),
    });
  },

  openSlackInBrowser: async (workspaceUrl?: string | null) => {
    set({ externalLoginPending: true, importError: null });
    await runAsyncAction({
      key: "import:browser",
      onStart: () => {},
      task: () => tauriApi.openSlackInBrowser(workspaceUrl),
      onSuccess: () => {},
      onError: (err) => set({ externalLoginPending: false, importError: err }),
    });
  },

  clearExternalLoginPending: () => set({ externalLoginPending: false }),

  handleWebviewImported: async (result) => {
    const activeId =
      result.activeWorkspaceId ??
      result.workspaces.find((w) => w.isActive)?.id ??
      result.workspaces[0]?.id ??
      null;

    set({
      importing: false,
      webviewLoginPending: false,
      importError: null,
      workspaces: result.workspaces,
      activeWorkspaceId: activeId,
      activePanel: "messages",
      conversations: [],
      activeChannelId: null,
      messages: [],
    });

    if (activeId) {
      await get().validateActiveSession();
      await get().loadConversations(activeId, true);
      await get().refreshMetrics();
    }
  },

  handleWebviewEnded: (timedOut) => {
    set({
      webviewLoginPending: false,
      importError: timedOut
        ? {
            code: "session_expired",
            message: "Sign-in window timed out before Slack authentication completed.",
            hint: "Try opening Slack in your browser again.",
            fallbackAvailable: true,
          }
        : null,
    });
  },
});
