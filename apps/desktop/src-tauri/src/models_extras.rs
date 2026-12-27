use serde::{Deserialize, Serialize};

use crate::models::Message;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChannelPin {
    pub channel_id: String,
    pub message: Message,
    pub pinned_by: Option<String>,
    pub created: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChannelBookmark {
    pub id: String,
    pub channel_id: String,
    pub title: String,
    pub link: String,
    pub emoji: Option<String>,
    pub icon_url: Option<String>,
    pub bookmark_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SidebarSectionInfo {
    pub id: String,
    pub name: String,
    pub section_type: String,
    pub channel_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackConnectInvite {
    pub id: String,
    pub channel_id: Option<String>,
    pub channel_name: String,
    pub direction: String,
    pub status: String,
    pub inviting_team_name: Option<String>,
    pub inviting_user_name: Option<String>,
    pub recipient_email: Option<String>,
    pub date_created: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserGroup {
    pub id: String,
    pub name: String,
    pub handle: String,
    pub description: Option<String>,
    pub user_count: i64,
    pub user_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedLaterItem {
    pub workspace_id: String,
    pub channel_id: String,
    pub ts: String,
    pub state: String,
    pub date_created: i64,
    pub date_due: Option<i64>,
    pub date_completed: Option<i64>,
    pub message: Option<crate::models::Message>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReminderItem {
    pub id: String,
    pub text: String,
    pub time: i64,
    pub complete_ts: Option<i64>,
    pub recurring: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomEmojiEntry {
    pub name: String,
    pub url: String,
    pub alias_for: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileCommentItem {
    pub id: String,
    pub user_id: Option<String>,
    pub user_name: Option<String>,
    pub comment: String,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileDetailsInfo {
    pub id: String,
    pub name: String,
    pub title: String,
    pub mimetype: Option<String>,
    pub filetype: Option<String>,
    pub size: Option<i64>,
    pub created: i64,
    pub user_id: Option<String>,
    pub user_name: Option<String>,
    pub permalink: Option<String>,
    pub channels: Vec<String>,
    pub comments: Vec<FileCommentItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfileField {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfileDetails {
    pub id: String,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub real_name: Option<String>,
    pub title: Option<String>,
    pub pronouns: Option<String>,
    pub status_text: Option<String>,
    pub status_emoji: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub tz: Option<String>,
    pub tz_label: Option<String>,
    pub tz_offset: Option<i64>,
    pub avatar_url: Option<String>,
    pub is_bot: bool,
    pub is_admin: bool,
    pub custom_fields: Vec<UserProfileField>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserDndInfo {
    pub dnd_enabled: bool,
    pub snooze_enabled: bool,
    pub snooze_endtime: Option<i64>,
    pub next_dnd_start_ts: Option<i64>,
    pub next_dnd_end_ts: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledMessageResult {
    pub scheduled_message_id: String,
    pub channel_id: String,
    pub post_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledMessageItem {
    pub id: String,
    pub channel_id: String,
    pub post_at: i64,
    pub date_created: i64,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UploadedFileResult {
    pub file_id: String,
    pub title: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutboxItem {
    pub id: i64,
    pub workspace_id: String,
    pub channel_id: String,
    pub thread_ts: Option<String>,
    pub text: String,
    pub queued_at: i64,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportArchiveResult {
    pub path: String,
    pub bytes: u64,
    pub message_count: usize,
    pub format: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationJumpTarget {
    pub workspace_id: String,
    pub channel_id: String,
    pub ts: Option<String>,
    pub thread_ts: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AutostartState {
    pub enabled: bool,
    pub start_minimized: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DeepLinkTarget {
    pub workspace_id: Option<String>,
    pub channel_id: Option<String>,
    pub user_id: Option<String>,
    pub ts: Option<String>,
    pub thread_ts: Option<String>,
    pub raw_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_notes: Option<String>,
    pub release_url: String,
    pub download_url: Option<String>,
    pub published_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgressEvent {
    pub status: String,
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: Option<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppViewBlock {
    pub block_type: String,
    pub block_id: String,
    pub text: Option<String>,
    pub label: Option<String>,
    pub hint: Option<String>,
    pub optional: bool,
    pub multiline: bool,
    pub placeholder: Option<String>,
    pub input_element: Option<crate::models::BlockActionElement>,
    #[serde(default)]
    pub actions: Vec<crate::models::BlockActionElement>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppViewSurface {
    pub view_id: String,
    pub view_type: String,
    pub title: String,
    pub submit_label: Option<String>,
    pub close_label: Option<String>,
    pub callback_id: Option<String>,
    pub app_id: Option<String>,
    #[serde(default)]
    pub blocks: Vec<AppViewBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CanvasDocument {
    pub id: String,
    pub channel_id: Option<String>,
    pub title: String,
    pub markdown: String,
    pub updated_at: i64,
    pub remote_synced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SlackListItem {
    pub id: String,
    pub title: String,
    pub status: String,
    pub priority: String,
    pub assignee: Option<String>,
    pub due_date: Option<String>,
    pub completed: bool,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SlackListBoard {
    pub id: String,
    pub channel_id: String,
    pub title: String,
    pub items: Vec<SlackListItem>,
    pub updated_at: i64,
    pub remote_synced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkflowShortcut {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub channel_id: Option<String>,
    pub trigger_url: Option<String>,
    pub app_name: Option<String>,
    pub is_featured: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkflowTriggerResult {
    pub ok: bool,
    pub message: String,
    pub opened_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AiCatchupInputMessage {
    pub author: String,
    pub text: String,
    pub ts: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AiCatchupSummary {
    pub headline: String,
    pub bullets: Vec<String>,
    pub action_items: Vec<String>,
    pub model_used: String,
    pub message_count: usize,
    pub generated_at: i64,
}
