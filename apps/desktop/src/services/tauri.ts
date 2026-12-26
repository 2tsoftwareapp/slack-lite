import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { beginIpcCall, endIpcCall, recordIpcTiming } from "@/lib/asyncState/tracker";
import type {
  BrowserId,
  BrowserProfile,
  ChannelBookmark,
  ChannelPin,
  CommandError,
  Conversation,
  DetailedMetrics,
  DetectedBrowser,
  DownloadedFile,
  DraftItem,
  FilePreviewData,
  ImportSessionResult,
  Message,
  MessagePage,
  OutboxItem,
  RealtimeEvent,
  RealtimeStatus,
  RuntimeMetrics,
  ScheduledMessageResult,
  SessionStatus,
  StorageMetrics,
  UploadedFileResult,
  UserDndInfo,
  Workspace,
  WorkspaceFileItem,
  WorkspaceUser,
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
  const startedAt = performance.now();
  if (track) beginIpcCall();
  try {
    const result = await invoke<T>(command, args);
    recordIpcTiming(command, performance.now() - startedAt, true);
    return result;
  } catch (err) {
    recordIpcTiming(command, performance.now() - startedAt, false);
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

  openExternalUrl: (url: string) => invokeRust<void>("open_external_url", { url }),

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

  revealInFileManager: (path: string) =>
    invokeRust<void>("reveal_in_file_manager", { path }),

  fetchFilePreview: (workspaceId: string, fileUrl: string) =>
    invokeRust<FilePreviewData>("fetch_file_preview", { workspaceId, fileUrl }),

  setChannelStarred: (workspaceId: string, channelId: string, starred: boolean) =>
    invokeRust<void>("set_channel_starred", { workspaceId, channelId, starred }),

  markChannelRead: (workspaceId: string, channelId: string) =>
    invokeRust<void>("mark_channel_read", { workspaceId, channelId }),

  leaveChannel: (workspaceId: string, channelId: string, isDm: boolean) =>
    invokeRust<void>("leave_channel", { workspaceId, channelId, isDm }),

  browseChannels: (workspaceId: string) =>
    invokeRust<Conversation[]>("browse_channels", { workspaceId }),

  joinChannel: (workspaceId: string, channelId: string) =>
    invokeRust<Conversation>("join_channel", { workspaceId, channelId }),

  listWorkspaceUsers: (workspaceId: string) =>
    invokeRust<WorkspaceUser[]>("list_workspace_users", { workspaceId }),

  openDm: (workspaceId: string, userId: string) =>
    invokeRust<Conversation>("open_dm", { workspaceId, userId }),

  listDrafts: (workspaceId: string) =>
    invokeRust<DraftItem[]>("list_drafts", { workspaceId }, { silent: true }),

  saveDraft: (workspaceId: string, channelId: string, text: string) =>
    invokeRust<void>("save_draft", { workspaceId, channelId, text }, { silent: true }),

  listThreadsOverview: (workspaceId: string, limit = 80) =>
    invokeRust<Message[]>("list_threads_overview", { workspaceId, limit }),

  listWorkspaceFiles: (workspaceId: string, limit = 100) =>
    invokeRust<WorkspaceFileItem[]>("list_workspace_files", { workspaceId, limit }),

  getRuntimeMetrics: () =>
    invokeRust<RuntimeMetrics>("get_runtime_metrics", undefined, { silent: true }),

  getDetailedMetrics: () =>
    invokeRust<DetailedMetrics>("get_detailed_metrics", undefined, { silent: true }),

  optimizeLocalDb: () => invokeRust<StorageMetrics>("optimize_local_db"),

  listPins: (workspaceId: string, channelId: string) =>
    invokeRust<ChannelPin[]>("list_pins", { workspaceId, channelId }),

  addPin: (workspaceId: string, channelId: string, ts: string) =>
    invokeRust<void>("add_pin", { workspaceId, channelId, ts }),

  removePin: (workspaceId: string, channelId: string, ts: string) =>
    invokeRust<void>("remove_pin", { workspaceId, channelId, ts }),

  listBookmarks: (workspaceId: string, channelId: string) =>
    invokeRust<ChannelBookmark[]>("list_bookmarks", { workspaceId, channelId }),

  listCustomEmojis: (workspaceId: string) =>
    invokeRust<Record<string, string>>("list_custom_emojis", { workspaceId }, { silent: true }),

  getUserDnd: (workspaceId: string, userId: string) =>
    invokeRust<UserDndInfo>("get_user_dnd", { workspaceId, userId }, { silent: true }),

  scheduleMessage: (
    workspaceId: string,
    channelId: string,
    text: string,
    postAt: number,
    threadTs?: string,
  ) =>
    invokeRust<ScheduledMessageResult>("schedule_message", {
      workspaceId,
      channelId,
      text,
      postAt,
      threadTs: threadTs ?? null,
    }),

  uploadFileBytes: (
    workspaceId: string,
    channelId: string,
    fileName: string,
    bytes: number[],
    comment?: string,
    threadTs?: string,
  ) =>
    invokeRust<UploadedFileResult>("upload_file_bytes", {
      workspaceId,
      channelId,
      fileName,
      bytes,
      comment: comment ?? null,
      threadTs: threadTs ?? null,
    }),

  listChannelFiles: (workspaceId: string, channelId: string, limit = 200) =>
    invokeRust<WorkspaceFileItem[]>("list_channel_files", { workspaceId, channelId, limit }),

  sendDesktopNotification: (
    title: string,
    body: string,
    subtitle?: string | null,
    sound = true,
  ) =>
    invokeRust<void>(
      "send_desktop_notification",
      { title, body, subtitle: subtitle ?? null, sound },
      { silent: true },
    ),

  setChannelTopic: (workspaceId: string, channelId: string, topic: string) =>
    invokeRust<string>("set_channel_topic", { workspaceId, channelId, topic }),

  setChannelPurpose: (workspaceId: string, channelId: string, purpose: string) =>
    invokeRust<string>("set_channel_purpose", { workspaceId, channelId, purpose }),

  startRealtime: (workspaceId: string) =>
    invokeRust<void>("start_realtime", { workspaceId }, { silent: true }),

  stopRealtime: () => invokeRust<void>("stop_realtime", undefined, { silent: true }),

  getRealtimeStatus: () =>
    invokeRust<RealtimeStatus>("get_realtime_status", undefined, { silent: true }),

  subscribePresence: (userIds: string[]) =>
    invokeRust<void>("subscribe_presence", { userIds }, { silent: true }),

  getUsersPresence: (workspaceId: string, userIds: string[]) =>
    invokeRust<Record<string, string>>(
      "get_users_presence",
      { workspaceId, userIds },
      { silent: true },
    ),

  setUserPresence: (workspaceId: string, presence: "auto" | "away") =>
    invokeRust<string>("set_user_presence", { workspaceId, presence }),

  listOutbox: (workspaceId: string) =>
    invokeRust<OutboxItem[]>("list_outbox", { workspaceId }, { silent: true }),

  enqueueOutbox: (
    workspaceId: string,
    channelId: string,
    text: string,
    threadTs?: string | null,
    lastError?: string | null,
  ) =>
    invokeRust<OutboxItem>("enqueue_outbox", {
      workspaceId,
      channelId,
      threadTs: threadTs ?? null,
      text,
      lastError: lastError ?? null,
    }),

  removeOutbox: (id: number) => invokeRust<void>("remove_outbox", { id }, { silent: true }),

  markOutboxError: (id: number, message: string) =>
    invokeRust<void>("mark_outbox_error", { id, message }, { silent: true }),

  onRealtimeEvent: (cb: (event: RealtimeEvent) => void): Promise<UnlistenFn> =>
    listen<RealtimeEvent>("slack:rtm", (event) => cb(event.payload)),

  onWebviewSessionImported: (cb: (result: ImportSessionResult) => void): Promise<UnlistenFn> =>
    listen<ImportSessionResult>("session:imported", (event) => cb(event.payload)),

  onWebviewLoginCancelled: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-cancelled", () => cb()),

  onWebviewLoginTimeout: (cb: () => void): Promise<UnlistenFn> =>
    listen<void>("session:webview-timeout", () => cb()),
};
