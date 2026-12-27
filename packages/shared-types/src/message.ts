import type { BlockActionElement } from "./appView";

export interface Reaction {
  name: string;
  count: number;
  users: string[];
}

export interface MessageFile {
  id: string;
  name: string;
  title: string | null;
  mimetype: string | null;
  filetype: string | null;
  size: number | null;
  urlPrivate: string | null;
  thumbUrl: string | null;
  textPreview?: string | null;
}

export interface MessageAttachment {
  title: string | null;
  titleLink: string | null;
  text: string | null;
  fallback: string | null;
  serviceName: string | null;
  authorName: string | null;
  imageUrl: string | null;
}

export interface ThreadParticipant {
  userId: string;
  userName: string | null;
  avatarUrl: string | null;
}

export type { AiCatchupInputMessage, AiCatchupProvider, AiCatchupSummary } from "./aiCatchup";
export type {
  AppViewBlock,
  AppViewSurface,
  BlockActionElement,
  BlockActionOption,
} from "./appView";
export type { CanvasDocument } from "./canvas";
export type {
  SlackListBoard,
  SlackListItem,
  SlackListPriority,
  SlackListStatus,
} from "./slackList";
export type { WorkflowShortcut, WorkflowTriggerResult } from "./workflow";

export interface Message {
  workspaceId: string;
  channelId: string;
  ts: string;
  userId: string | null;
  userName: string | null;
  avatarUrl: string | null;
  text: string;
  threadTs: string | null;
  replyCount: number;
  latestReplyTs?: string | null;
  replyUsers?: ThreadParticipant[];
  editedTs: string | null;
  deleted: boolean;
  reactions: Reaction[];
  files: MessageFile[];
  attachments: MessageAttachment[];
  blockActions?: BlockActionElement[];
  createdAt: number;
  /** Client-only optimistic delivery state; never persisted or returned by Rust IPC. */
  optimisticStatus?: "sending" | "failed";
}

export interface MessagePage {
  messages: Message[];
  nextCursor: string | null;
  hasMore: boolean;
  hasNewer?: boolean;
  fromCache: boolean;
}

export interface DownloadedFile {
  path: string;
  bytes: number;
  url: string;
}

export interface FilePreviewData {
  bytesBase64: string;
  contentType: string | null;
  size: number;
}

export interface DraftItem {
  workspaceId: string;
  channelId: string;
  text: string;
  updatedAt: number;
}

export type SavedLaterState = "in_progress" | "archived" | "completed";

export interface SavedLaterItem {
  workspaceId: string;
  channelId: string;
  ts: string;
  state: SavedLaterState;
  dateCreated: number;
  dateDue: number | null;
  dateCompleted: number | null;
  message: Message | null;
}

export interface ReminderItem {
  id: string;
  text: string;
  time: number;
  completeTs: number | null;
  recurring: boolean;
}

export interface CustomEmojiEntry {
  name: string;
  url: string;
  aliasFor: string | null;
}

export interface FileCommentItem {
  id: string;
  userId: string | null;
  userName: string | null;
  comment: string;
  timestamp: number;
}

export interface FileDetailsInfo {
  id: string;
  name: string;
  title: string;
  mimetype: string | null;
  filetype: string | null;
  size: number | null;
  created: number;
  userId: string | null;
  userName: string | null;
  permalink: string | null;
  channels: string[];
  comments: FileCommentItem[];
}

export interface WorkspaceFileItem {
  channelId: string;
  messageTs: string;
  userName: string | null;
  createdAt: number;
  file: MessageFile;
}

export interface ScheduledMessageResult {
  scheduledMessageId: string;
  channelId: string;
  postAt: number;
}

export interface ScheduledMessageItem {
  id: string;
  channelId: string;
  postAt: number;
  dateCreated: number;
  text: string;
}

export interface UploadedFileResult {
  fileId: string;
  title: string;
}

export interface OutboxItem {
  id: number;
  workspaceId: string;
  channelId: string;
  threadTs: string | null;
  text: string;
  queuedAt: number;
  lastError: string | null;
}

export type ExportArchiveFormat = "markdown" | "json" | "csv";

export interface ExportArchiveResult {
  path: string;
  bytes: number;
  messageCount: number;
  format: ExportArchiveFormat;
}
