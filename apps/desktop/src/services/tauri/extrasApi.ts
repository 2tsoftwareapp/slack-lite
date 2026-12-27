import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AiCatchupInputMessage,
  AiCatchupSummary,
  AppViewSurface,
  AutostartState,
  CanvasDocument,
  WorkspaceUser,
  ChannelBookmark,
  ChannelPin,
  ClearCacheResult,
  Conversation,
  DeepLinkTarget,
  DetailedMetrics,
  NotificationJumpTarget,
  OutboxItem,
  RealtimeEvent,
  RealtimeStatus,
  RuntimeMetrics,
  SavedLaterItem,
  ScheduledMessageResult,
  SlackListBoard,
  SlackListItem,
  StorageBreakdown,
  StorageMetrics,
  UpdateCheckResult,
  UpdateProgressEvent,
  UploadedFileResult,
  UserDndInfo,
  WorkflowShortcut,
  WorkflowTriggerResult,
  WorkspaceFileItem,
} from "@/types";
import { invokeRust } from "./invoke";

/** Safe Tauri event listener that returns a no-op unlisten in non-Tauri browser previews. */
async function safeListen<T>(event: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  if (typeof window === "undefined" || !("__TAURI_EVENT_PLUGIN_INTERNALS__" in window)) {
    return () => {};
  }
  const unlisten = await listen<T>(event, (e) => cb(e.payload));
  return () => {
    try {
      void Promise.resolve(unlisten()).catch(() => {});
    } catch {
      // Ignore cleanup errors outside Tauri runtime.
    }
  };
}

/** Metrics, channel extras, notifications, realtime RTM, presence, and SQLite outbox IPC commands. */
export const extrasApi = {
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

  addBookmark: (
    workspaceId: string,
    channelId: string,
    title: string,
    link: string,
    emoji?: string | null,
  ) =>
    invokeRust<ChannelBookmark>("add_bookmark", {
      workspaceId,
      channelId,
      title,
      link,
      emoji: emoji?.trim() || null,
    }),

  editBookmark: (
    workspaceId: string,
    channelId: string,
    bookmarkId: string,
    title: string,
    link: string,
    emoji?: string | null,
  ) =>
    invokeRust<ChannelBookmark>("edit_bookmark", {
      workspaceId,
      channelId,
      bookmarkId,
      title,
      link,
      emoji: emoji ?? null,
    }),

  removeBookmark: (workspaceId: string, channelId: string, bookmarkId: string) =>
    invokeRust<void>("remove_bookmark", { workspaceId, channelId, bookmarkId }),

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
    target?: NotificationJumpTarget | null,
  ) =>
    invokeRust<void>(
      "send_desktop_notification",
      { title, body, subtitle: subtitle ?? null, sound, target: target ?? null },
      { silent: true },
    ),

  focusMainWindow: () => invokeRust<void>("focus_main_window", undefined, { silent: true }),

  updateTrayState: (
    unreadCount: number,
    hasUnreads: boolean,
    dndActive: boolean,
    showDockBadge = true,
  ) =>
    invokeRust<void>(
      "update_tray_state",
      { unreadCount, hasUnreads, dndActive, showDockBadge },
      { silent: true },
    ),

  setMinimizeToTray: (enabled: boolean) =>
    invokeRust<void>("set_minimize_to_tray", { enabled }, { silent: true }),

  getAutostartState: () =>
    invokeRust<AutostartState>("get_autostart_state", undefined, { silent: true }),

  setAutostart: (enabled: boolean, startMinimized: boolean) =>
    invokeRust<AutostartState>("set_autostart", { enabled, startMinimized }),

  takePendingDeepLink: () =>
    invokeRust<DeepLinkTarget | null>("take_pending_deep_link", undefined, { silent: true }),

  parseDeepLinkUrl: (url: string) =>
    invokeRust<DeepLinkTarget>("parse_deep_link_url", { url }),

  checkForUpdates: () => invokeRust<UpdateCheckResult>("check_for_updates"),

  installUpdate: () => invokeRust<void>("install_update"),

  invokeBlockAction: (params: {
    workspaceId: string;
    channelId: string;
    messageTs: string;
    blockId: string;
    actionId: string;
    elementType: string;
    value?: string | null;
    values?: string[] | null;
  }) =>
    invokeRust<AppViewSurface | null>("invoke_block_action", {
      ...params,
      value: params.value ?? null,
      values: params.values ?? null,
    }),

  getAppHomeView: (workspaceId: string, botUserId: string) =>
    invokeRust<AppViewSurface | null>("get_app_home_view", { workspaceId, botUserId }),

  submitAppModal: (
    workspaceId: string,
    viewId: string,
    values: Record<string, Record<string, unknown>>,
  ) =>
    invokeRust<AppViewSurface | null>("submit_app_modal", {
      workspaceId,
      viewId,
      values,
    }),

  getStorageBreakdown: () =>
    invokeRust<StorageBreakdown>("get_storage_breakdown", undefined, { silent: true }),

  clearLocalCache: (clearDownloads: boolean, maxCacheMb: number | null) =>
    invokeRust<ClearCacheResult>("clear_local_cache", { clearDownloads, maxCacheMb }),

  listChannelWorkflows: (workspaceId: string, channelId: string) =>
    invokeRust<WorkflowShortcut[]>(
      "list_channel_workflows",
      { workspaceId, channelId },
      { silent: true },
    ),

  triggerWorkflowShortcut: (
    workspaceId: string,
    channelId: string,
    workflowId: string,
    triggerUrl?: string | null,
  ) =>
    invokeRust<WorkflowTriggerResult>("trigger_workflow_shortcut", {
      workspaceId,
      channelId,
      workflowId,
      triggerUrl: triggerUrl ?? null,
    }),

  summarizeMessagesAi: (payload: {
    provider: string;
    baseUrl: string;
    model: string;
    apiKey: string | null;
    scopeLabel: string;
    messages: AiCatchupInputMessage[];
  }) => invokeRust<AiCatchupSummary>("summarize_messages_ai", payload),

  listChannelLists: (workspaceId: string, channelId: string) =>
    invokeRust<SlackListBoard[]>("list_channel_lists", { workspaceId, channelId }, { silent: true }),

  upsertListItem: (workspaceId: string, listId: string, item: SlackListItem) =>
    invokeRust<SlackListItem>("upsert_list_item", { workspaceId, listId, item }, { silent: true }),

  deleteListItem: (workspaceId: string, listId: string, itemId: string) =>
    invokeRust<void>("delete_list_item", { workspaceId, listId, itemId }, { silent: true }),

  listChannelCanvases: (workspaceId: string, channelId: string) =>
    invokeRust<CanvasDocument[]>(
      "list_channel_canvases",
      { workspaceId, channelId },
      { silent: true },
    ),

  getChannelCanvas: (workspaceId: string, channelId: string) =>
    invokeRust<CanvasDocument | null>("get_channel_canvas", { workspaceId, channelId }),

  saveChannelCanvas: (params: {
    workspaceId: string;
    channelId: string;
    canvasId?: string | null;
    title: string;
    markdown: string;
  }) =>
    invokeRust<CanvasDocument>("save_channel_canvas", {
      ...params,
      canvasId: params.canvasId ?? null,
    }),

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

  createChannel: (
    workspaceId: string,
    name: string,
    isPrivate: boolean,
    description?: string,
  ) =>
    invokeRust<Conversation>("create_channel", {
      workspaceId,
      name,
      isPrivate,
      description: description?.trim() || null,
    }),

  renameChannel: (workspaceId: string, channelId: string, newName: string) =>
    invokeRust<Conversation>("rename_channel", { workspaceId, channelId, newName }),

  convertChannelToPrivate: (workspaceId: string, channelId: string) =>
    invokeRust<void>("convert_channel_to_private", { workspaceId, channelId }),

  convertChannelToPublic: (workspaceId: string, channelId: string) =>
    invokeRust<void>("convert_channel_to_public", { workspaceId, channelId }),

  archiveChannel: (workspaceId: string, channelId: string) =>
    invokeRust<void>("archive_channel", { workspaceId, channelId }),

  unarchiveChannel: (workspaceId: string, channelId: string) =>
    invokeRust<void>("unarchive_channel", { workspaceId, channelId }),

  listChannelMembers: (workspaceId: string, channelId: string) =>
    invokeRust<WorkspaceUser[]>("list_channel_members", { workspaceId, channelId }),

  inviteChannelMembers: (workspaceId: string, channelId: string, userIds: string[]) =>
    invokeRust<void>("invite_channel_members", { workspaceId, channelId, userIds }),

  kickChannelMember: (workspaceId: string, channelId: string, userId: string) =>
    invokeRust<void>("kick_channel_member", { workspaceId, channelId, userId }),

  listSavedLater: (workspaceId: string) =>
    invokeRust<SavedLaterItem[]>("list_saved_later", { workspaceId }, { silent: true }),

  updateSavedLater: (
    workspaceId: string,
    channelId: string,
    ts: string,
    action: "save" | "complete" | "reopen" | "archive" | "delete",
    dateDue?: number | null,
  ) =>
    invokeRust<void>(
      "update_saved_later",
      { workspaceId, channelId, ts, action, dateDue: dateDue ?? null },
      { silent: true },
    ),

  onRealtimeEvent: (cb: (event: RealtimeEvent) => void): Promise<UnlistenFn> =>
    safeListen<RealtimeEvent>("slack:rtm", cb),

  onNotificationClick: (cb: (target: NotificationJumpTarget) => void): Promise<UnlistenFn> =>
    safeListen<NotificationJumpTarget>("slack:notification-click", cb),

  onTrayAction: (
    cb: (action: "open_status" | "dnd_1h" | "dnd_resume") => void,
  ): Promise<UnlistenFn> =>
    safeListen<"open_status" | "dnd_1h" | "dnd_resume">("slack:tray-action", cb),

  onUpdateProgress: (cb: (progress: UpdateProgressEvent) => void): Promise<UnlistenFn> =>
    safeListen<UpdateProgressEvent>("slack:update-progress", cb),
};
