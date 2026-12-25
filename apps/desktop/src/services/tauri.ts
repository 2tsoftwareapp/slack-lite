import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { beginIpcCall, endIpcCall } from "@/lib/asyncState/tracker";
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

interface InvokeOptions {
  /** Skip incrementing the global active-IPC indicator (used for background telemetry). */
  silent?: boolean;
}

/**
 * Single wrapped IPC boundary for every Rust command.
 * Tracks global in-flight calls and normalizes all errors into `CommandError`.
 */
async function invokeRust<T>(
  command: string,
  args?: Record<string, unknown>,
  options?: InvokeOptions,
): Promise<T> {
  const track = !options?.silent;
  if (track) beginIpcCall();
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw normalizeCommandError(err);
  } finally {
    if (track) endIpcCall();
  }
}

export const tauriApi = {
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

  validateSession: (workspaceId?: string) =>
    invokeRust<SessionStatus>("validate_session", { workspaceId: workspaceId ?? null }),

  refreshSession: (workspaceId?: string) =>
    invokeRust<SessionStatus>("refresh_session", { workspaceId: workspaceId ?? null }),

  disconnectWorkspace: (workspaceId: string) =>
    invokeRust<void>("disconnect_workspace", { workspaceId }),

  listWorkspaces: () => invokeRust<Workspace[]>("list_workspaces"),

  setActiveWorkspace: (workspaceId: string) =>
    invokeRust<Workspace>("set_active_workspace", { workspaceId }),

  listConversations: (workspaceId: string, forceRefresh = false) =>
    invokeRust<Conversation[]>("list_conversations", { workspaceId, forceRefresh }),

  getMessages: (
    workspaceId: string,
    channelId: string,
    options?: { cursor?: string | null; limit?: number; forceRefresh?: boolean },
  ) =>
    invokeRust<MessagePage>("get_messages", {
      workspaceId,
      channelId,
      cursor: options?.cursor ?? null,
      limit: options?.limit ?? 50,
      forceRefresh: options?.forceRefresh ?? false,
    }),

  getMessagesAround: (workspaceId: string, channelId: string, targetTs: string, limit = 50) =>
    invokeRust<MessagePage>("get_messages_around", {
      workspaceId,
      channelId,
      targetTs,
      limit,
    }),

  sendMessage: (workspaceId: string, channelId: string, text: string, threadTs?: string) =>
    invokeRust<Message>("send_message", {
      workspaceId,
      channelId,
      text,
      threadTs: threadTs ?? null,
    }),

  editMessage: (workspaceId: string, channelId: string, ts: string, text: string) =>
    invokeRust<Message>("edit_message", { workspaceId, channelId, ts, text }),

  deleteMessage: (workspaceId: string, channelId: string, ts: string) =>
    invokeRust<void>("delete_message", { workspaceId, channelId, ts }),

  addReaction: (workspaceId: string, channelId: string, ts: string, name: string) =>
    invokeRust<void>("add_reaction", { workspaceId, channelId, ts, name }),

  getThread: (workspaceId: string, channelId: string, threadTs: string, cursor?: string) =>
    invokeRust<MessagePage>("get_thread", {
      workspaceId,
      channelId,
      threadTs,
      cursor: cursor ?? null,
    }),

  searchMessages: (workspaceId: string, query: string) =>
    invokeRust<Message[]>("search_messages", { workspaceId, query }),

  searchLocalMessages: (workspaceId: string, query: string, limit = 100) =>
    invokeRust<Message[]>("search_local_messages", { workspaceId, query, limit }),

  downloadFile: (workspaceId: string, fileUrl: string, fileName: string) =>
    invokeRust<DownloadedFile>("download_file", { workspaceId, fileUrl, fileName }),

  setChannelStarred: (workspaceId: string, channelId: string, starred: boolean) =>
    invokeRust<void>("set_channel_starred", { workspaceId, channelId, starred }),

  getRuntimeMetrics: () =>
    invokeRust<RuntimeMetrics>("get_runtime_metrics", undefined, { silent: true }),

  onWebviewSessionImported: (cb: (result: ImportSessionResult) => void): Promise<UnlistenFn> =>
    listen<ImportSessionResult>("session:imported", (event) => cb(event.payload)),

  onWebviewLoginCancelled: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-cancelled", () => cb()),

  onWebviewLoginTimeout: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-timeout", () => cb()),
};
