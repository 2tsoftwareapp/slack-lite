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

export interface BlockActionOption {
  text: string;
  value: string;
}

export interface BlockActionElement {
  elementType: "button" | "static_select" | "datepicker" | "timepicker" | "checkboxes" | "overflow";
  actionId: string;
  blockId: string;
  text: string | null;
  value: string | null;
  style: string | null;
  url: string | null;
  initialValue: string | null;
  initialValues: string[];
  options: BlockActionOption[];
}

export interface AppViewBlock {
  blockType: "header" | "section" | "divider" | "context" | "actions" | "input";
  blockId: string;
  text: string | null;
  label: string | null;
  hint: string | null;
  optional: boolean;
  multiline: boolean;
  placeholder: string | null;
  inputElement: BlockActionElement | null;
  actions: BlockActionElement[];
}

export interface AppViewSurface {
  viewId: string;
  viewType: "home" | "modal";
  title: string;
  submitLabel: string | null;
  closeLabel: string | null;
  callbackId: string | null;
  appId: string | null;
  blocks: AppViewBlock[];
}

export interface CanvasDocument {
  id: string;
  channelId: string | null;
  title: string;
  markdown: string;
  updatedAt: number;
  remoteSynced: boolean;
}

export type SlackListStatus = "todo" | "in_progress" | "blocked" | "done";
export type SlackListPriority = "low" | "medium" | "high" | "urgent";

export interface SlackListItem {
  id: string;
  title: string;
  status: SlackListStatus;
  priority: SlackListPriority;
  assignee: string | null;
  dueDate: string | null;
  completed: boolean;
  updatedAt: number;
}

export interface SlackListBoard {
  id: string;
  channelId: string;
  title: string;
  items: SlackListItem[];
  updatedAt: number;
  remoteSynced: boolean;
}

export interface WorkflowShortcut {
  id: string;
  title: string;
  description: string | null;
  channelId: string | null;
  triggerUrl: string | null;
  appName: string | null;
  isFeatured: boolean;
}

export interface WorkflowTriggerResult {
  ok: boolean;
  message: string;
  openedUrl: string | null;
}

export type AiCatchupProvider = "ollama" | "openai_compatible" | "gemini";

export interface AiCatchupInputMessage {
  author: string;
  text: string;
  ts: string;
}

export interface AiCatchupSummary {
  headline: string;
  bullets: string[];
  actionItems: string[];
  modelUsed: string;
  messageCount: number;
  generatedAt: number;
}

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
