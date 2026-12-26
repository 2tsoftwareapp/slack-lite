import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  BrowserId,
  BrowserProfile,
  DetectedBrowser,
  ImportSessionResult,
  SessionStatus,
} from "@/types";
import { invokeRust } from "./invoke";

/** Session import, browser detection, validation, and external URL IPC commands. */
export const sessionApi = {
  detectBrowsers: () => invokeRust<DetectedBrowser[]>("detect_browsers"),

  listBrowserProfiles: (browserId: BrowserId) =>
    invokeRust<BrowserProfile[]>("list_browser_profiles", { browserId }),

  importSession: (browserId: BrowserId, profileDir: string, consentGranted: boolean) =>
    invokeRust<ImportSessionResult>("import_session", {
      browserId,
      profileDir,
      consentGranted,
    }),

  startWebviewLogin: (workspaceUrl?: string | null) =>
    invokeRust<void>("start_webview_login", { workspaceUrl: workspaceUrl ?? null }),

  openSlackInBrowser: (workspaceUrl?: string | null) =>
    invokeRust<void>("open_slack_in_browser", { workspaceUrl: workspaceUrl ?? null }),

  openExternalUrl: (url: string) => invokeRust<void>("open_external_url", { url }),

  validateSession: (workspaceId?: string) =>
    invokeRust<SessionStatus>("validate_session", { workspaceId: workspaceId ?? null }),

  refreshSession: (workspaceId?: string) =>
    invokeRust<SessionStatus>("refresh_session", { workspaceId: workspaceId ?? null }),

  disconnectWorkspace: (workspaceId: string) =>
    invokeRust<void>("disconnect_workspace", { workspaceId }),

  onWebviewSessionImported: (cb: (result: ImportSessionResult) => void): Promise<UnlistenFn> =>
    listen<ImportSessionResult>("session:imported", (event) => cb(event.payload)),

  onWebviewLoginCancelled: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-cancelled", () => cb()),

  onWebviewLoginTimeout: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-timeout", () => cb()),
};
