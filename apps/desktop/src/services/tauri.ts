import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  BrowserId,
  BrowserProfile,
  CommandError,
  Conversation,
  DetectedBrowser,
  DownloadedFile,
  ImportSessionResult,
  Message,
  MessagePage,
  RuntimeMetrics,
  SessionStatus,
  Workspace,
} from "@/types";

export function normalizeCommandError(error: unknown): CommandError {
  if (error && typeof error === "object" && "code" in error && "message" in error) {
    const err = error as CommandError;
    return {
      code: err.code,
      message: String(err.message),
      hint: err.hint ?? null,
      fallbackAvailable: Boolean(err.fallbackAvailable),
    };
  }
  return {
    code: "internal_error",
    message: error instanceof Error ? error.message : String(error),
    hint: null,
    fallbackAvailable: false,
  };
}

export const tauriApi = {
  detectBrowsers: () => invoke<DetectedBrowser[]>("detect_browsers"),

  listBrowserProfiles: (browserId: BrowserId) =>
    invoke<BrowserProfile[]>("list_browser_profiles", { browserId }),

  importSession: (browserId: BrowserId, profileDir: string, consentGranted: boolean) =>
    invoke<ImportSessionResult>("import_session", {
      browserId,
      profileDir,
      consentGranted,
    }),

  startWebviewLogin: (workspaceUrl?: string | null) =>
    invoke<void>("start_webview_login", { workspaceUrl: workspaceUrl ?? null }),

  openSlackInBrowser: (workspaceUrl?: string | null) =>
    invoke<void>("open_slack_in_browser", { workspaceUrl: workspaceUrl ?? null }),

  validateSession: (workspaceId?: string) =>
    invoke<SessionStatus>("validate_session", { workspaceId: workspaceId ?? null }),

  refreshSession: (workspaceId?: string) =>
    invoke<SessionStatus>("refresh_session", { workspaceId: workspaceId ?? null }),

  disconnectWorkspace: (workspaceId: string) =>
    invoke<void>("disconnect_workspace", { workspaceId }),

  listWorkspaces: () => invoke<Workspace[]>("list_workspaces"),

  setActiveWorkspace: (workspaceId: string) =>
    invoke<Workspace>("set_active_workspace", { workspaceId }),

  listConversations: (workspaceId: string, forceRefresh = false) =>
    invoke<Conversation[]>("list_conversations", { workspaceId, forceRefresh }),

  getMessages: (
    workspaceId: string,
    channelId: string,
    options?: { cursor?: string | null; limit?: number; forceRefresh?: boolean },
  ) =>
    invoke<MessagePage>("get_messages", {
      workspaceId,
      channelId,
      cursor: options?.cursor ?? null,
      limit: options?.limit ?? 50,
      forceRefresh: options?.forceRefresh ?? false,
    }),

  sendMessage: (workspaceId: string, channelId: string, text: string, threadTs?: string) =>
    invoke<Message>("send_message", {
      workspaceId,
      channelId,
      text,
      threadTs: threadTs ?? null,
    }),

  editMessage: (workspaceId: string, channelId: string, ts: string, text: string) =>
    invoke<Message>("edit_message", { workspaceId, channelId, ts, text }),

  deleteMessage: (workspaceId: string, channelId: string, ts: string) =>
    invoke<void>("delete_message", { workspaceId, channelId, ts }),

  addReaction: (workspaceId: string, channelId: string, ts: string, name: string) =>
    invoke<void>("add_reaction", { workspaceId, channelId, ts, name }),

  getThread: (workspaceId: string, channelId: string, threadTs: string, cursor?: string) =>
    invoke<MessagePage>("get_thread", {
      workspaceId,
      channelId,
      threadTs,
      cursor: cursor ?? null,
    }),

  searchMessages: (workspaceId: string, query: string) =>
    invoke<Message[]>("search_messages", { workspaceId, query }),

  downloadFile: (workspaceId: string, fileUrl: string, fileName: string) =>
    invoke<DownloadedFile>("download_file", { workspaceId, fileUrl, fileName }),

  getRuntimeMetrics: () => invoke<RuntimeMetrics>("get_runtime_metrics"),

  onWebviewSessionImported: (cb: (result: ImportSessionResult) => void): Promise<UnlistenFn> =>
    listen<ImportSessionResult>("session:imported", (event) => cb(event.payload)),

  onWebviewLoginCancelled: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-cancelled", () => cb()),

  onWebviewLoginTimeout: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-timeout", () => cb()),
};
