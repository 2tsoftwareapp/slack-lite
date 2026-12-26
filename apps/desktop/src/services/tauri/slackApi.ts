import type {
  Conversation,
  DownloadedFile,
  DraftItem,
  FilePreviewData,
  Message,
  MessagePage,
  Workspace,
  WorkspaceFileItem,
  WorkspaceUser,
} from "@/types";
import { invokeRust } from "./invoke";

/** Core Slack workspace, conversation, messaging, search, file, and draft IPC commands. */
export const slackApi = {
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

  sendMessage: (
    workspaceId: string,
    channelId: string,
    text: string,
    threadTs?: string,
    replyBroadcast = false,
  ) =>
    invokeRust<Message>("send_message", {
      workspaceId,
      channelId,
      text,
      threadTs: threadTs ?? null,
      replyBroadcast,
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

  revealInFileManager: (path: string) => invokeRust<void>("reveal_in_file_manager", { path }),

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
};
