import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type { AppSliceCreator, SessionImportSlice } from "./types";

export const createSessionImportSlice: AppSliceCreator<SessionImportSlice> = (set, get) => ({
  browsers: [],
  selectedBrowserId: null,
  profiles: [],
  selectedProfileDir: null,
  loadingBrowsers: false,
  loadingProfiles: false,
  importing: false,
  webviewLoginPending: false,
  externalLoginPending: false,
  importError: null,

  refreshBrowsers: async () => {
    set({ loadingBrowsers: true, importError: null });
    try {
      const browsers = await tauriApi.detectBrowsers();
      const nextId = browsers[0]?.id ?? null;
      set({ browsers, selectedBrowserId: nextId, loadingBrowsers: false });
      if (nextId) {
        await get().selectBrowser(nextId);
      } else {
        set({ profiles: [], selectedProfileDir: null });
      }
    } catch (err) {
      set({ loadingBrowsers: false, importError: normalizeCommandError(err) });
    }
  },

  selectBrowser: async (browserId) => {
    set({
      selectedBrowserId: browserId,
      loadingProfiles: true,
      profiles: [],
      selectedProfileDir: null,
      importError: null,
    });
    try {
      const profiles = await tauriApi.listBrowserProfiles(browserId);
      const preferred =
        profiles.find((p) => (p.slackCookieCount ?? 0) > 0) ??
        profiles.find((p) => p.isLastUsed) ??
        profiles[0] ??
        null;
      set({
        profiles,
        selectedProfileDir: preferred?.dir ?? null,
        loadingProfiles: false,
      });
    } catch (err) {
      set({ loadingProfiles: false, importError: normalizeCommandError(err) });
    }
  },

  selectProfile: (profileDir) => set({ selectedProfileDir: profileDir, importError: null }),

  importSelectedProfile: async (consentGranted) => {
    const { selectedBrowserId, selectedProfileDir } = get();
    if (!selectedBrowserId || !selectedProfileDir) return;

    set({ importing: true, importError: null });
    try {
      const result = await tauriApi.importSession(
        selectedBrowserId,
        selectedProfileDir,
        consentGranted,
      );
      await get().handleWebviewImported(result);
    } catch (err) {
      set({ importing: false, importError: normalizeCommandError(err) });
    }
  },

  startWebviewLogin: async (workspaceUrl?: string | null) => {
    set({ webviewLoginPending: true, importError: null });
    try {
      await tauriApi.startWebviewLogin(workspaceUrl);
    } catch (err) {
      set({ webviewLoginPending: false, importError: normalizeCommandError(err) });
    }
  },

  openSlackInBrowser: async (workspaceUrl?: string | null) => {
    set({ externalLoginPending: true, importError: null });
    try {
      await tauriApi.openSlackInBrowser(workspaceUrl);
    } catch (err) {
      set({ externalLoginPending: false, importError: normalizeCommandError(err) });
    }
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
            hint: "Try opening the Slack sign-in window again.",
            fallbackAvailable: true,
          }
        : null,
    });
  },
});
