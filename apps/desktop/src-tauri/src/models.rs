use serde::{Deserialize, Serialize};

pub use crate::models_extras::*;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BrowserId {
    Chrome,
    Chromium,
    Edge,
    Brave,
    Firefox,
}

impl BrowserId {
    pub fn as_str(&self) -> &'static str {
        match self {
            BrowserId::Chrome => "chrome",
            BrowserId::Chromium => "chromium",
            BrowserId::Edge => "edge",
            BrowserId::Brave => "brave",
            BrowserId::Firefox => "firefox",
        }
    }

    pub fn display_name(&self) -> &'static str {
        match self {
            BrowserId::Chrome => "Google Chrome",
            BrowserId::Chromium => "Chromium",
            BrowserId::Edge => "Microsoft Edge",
            BrowserId::Brave => "Brave",
            BrowserId::Firefox => "Mozilla Firefox",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedBrowser {
    pub id: BrowserId,
    pub name: String,
    pub family: String,
    pub data_dir: String,
    pub profile_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserProfile {
    pub browser_id: BrowserId,
    pub dir: String,
    pub display_name: String,
    pub profile_path: String,
    pub is_last_used: bool,
    pub has_cookies_db: bool,
    pub slack_cookie_count: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    pub domain: Option<String>,
    pub url: Option<String>,
    pub icon_url: Option<String>,
    pub user_id: Option<String>,
    pub user_name: Option<String>,
    pub is_active: bool,
    pub source_browser: Option<String>,
    pub source_profile: Option<String>,
    pub cookie_expires_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportSessionResult {
    pub workspaces: Vec<Workspace>,
    pub active_workspace_id: Option<String>,
    pub import_method: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionHealth {
    Valid,
    Expired,
    Missing,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionStatus {
    pub health: SessionHealth,
    pub workspace: Option<Workspace>,
    pub cookie_expires_at: Option<i64>,
    pub error_code: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ConversationType {
    PublicChannel,
    PrivateChannel,
    Im,
    Mpim,
}

impl ConversationType {
    pub fn as_str(&self) -> &'static str {
        match self {
            ConversationType::PublicChannel => "public_channel",
            ConversationType::PrivateChannel => "private_channel",
            ConversationType::Im => "im",
            ConversationType::Mpim => "mpim",
        }
    }

    pub fn from_db(value: &str) -> Self {
        match value {
            "private_channel" => ConversationType::PrivateChannel,
            "im" => ConversationType::Im,
            "mpim" => ConversationType::Mpim,
            _ => ConversationType::PublicChannel,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub conversation_type: ConversationType,
    pub topic: Option<String>,
    pub purpose: Option<String>,
    pub is_archived: bool,
    pub is_member: bool,
    pub num_members: Option<i64>,
    pub dm_user_id: Option<String>,
    pub avatar_url: Option<String>,
    pub is_bot: bool,
    pub last_message_ts: Option<String>,
    pub sort_order: Option<i64>,
    pub has_unreads: bool,
    pub mention_count: i64,
    pub section_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reaction {
    pub name: String,
    pub count: i64,
    pub users: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MessageFile {
    pub id: String,
    pub name: String,
    pub title: Option<String>,
    pub mimetype: Option<String>,
    pub filetype: Option<String>,
    pub size: Option<i64>,
    pub url_private: Option<String>,
    pub thumb_url: Option<String>,
    /// Text Slack extracted from snippets/docs (searchable). Never contains credentials.
    #[serde(default)]
    pub text_preview: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MessageAttachment {
    pub title: Option<String>,
    pub title_link: Option<String>,
    pub text: Option<String>,
    pub fallback: Option<String>,
    pub service_name: Option<String>,
    pub author_name: Option<String>,
    pub image_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Message {
    pub workspace_id: String,
    pub channel_id: String,
    pub ts: String,
    pub user_id: Option<String>,
    pub user_name: Option<String>,
    pub avatar_url: Option<String>,
    pub text: String,
    pub thread_ts: Option<String>,
    pub reply_count: i64,
    pub edited_ts: Option<String>,
    pub deleted: bool,
    pub reactions: Vec<Reaction>,
    #[serde(default)]
    pub files: Vec<MessageFile>,
    #[serde(default)]
    pub attachments: Vec<MessageAttachment>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MessagePage {
    pub messages: Vec<Message>,
    pub next_cursor: Option<String>,
    pub has_more: bool,
    #[serde(default)]
    pub has_newer: bool,
    pub from_cache: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedFile {
    pub path: String,
    pub bytes: u64,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePreviewData {
    pub bytes_base64: String,
    pub content_type: Option<String>,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeMetrics {
    pub rss_mb: f64,
    pub core_rss_mb: f64,
    pub virtual_mb: f64,
    pub cpu_percent: f64,
    pub target_mb: f64,
    pub workspace_count: i64,
    pub conversation_count: i64,
    pub cached_message_count: i64,
    pub provider_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessMetrics {
    pub pid: u32,
    pub parent_pid: Option<u32>,
    pub name: String,
    pub role: String,
    pub rss_mb: f64,
    pub virtual_mb: f64,
    pub cpu_percent: f64,
    pub thread_count: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageMetrics {
    pub db_bytes: u64,
    pub wal_bytes: u64,
    pub shm_bytes: u64,
    pub downloads_bytes: u64,
    pub fts_enabled: bool,
    pub workspace_count: i64,
    pub conversation_count: i64,
    pub cached_message_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkMetrics {
    pub total_requests: u64,
    pub failed_requests: u64,
    pub rate_limited_count: u64,
    pub bytes_received: u64,
    pub bytes_sent: u64,
    pub in_flight_requests: u64,
    pub last_latency_ms: Option<u64>,
    pub last_sync_at_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MetricsSample {
    pub timestamp_ms: i64,
    pub total_rss_mb: f64,
    pub core_rss_mb: f64,
    pub cpu_percent: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetailedMetrics {
    pub summary: RuntimeMetrics,
    pub peak_rss_mb: f64,
    pub system_total_ram_mb: f64,
    pub system_used_ram_mb: f64,
    pub cpu_core_count: u32,
    pub uptime_secs: u64,
    pub total_threads: Option<u32>,
    pub processes: Vec<ProcessMetrics>,
    pub storage: StorageMetrics,
    pub network: NetworkMetrics,
    pub history: Vec<MetricsSample>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DraftItem {
    pub workspace_id: String,
    pub channel_id: String,
    pub text: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceFileItem {
    pub channel_id: String,
    pub message_ts: String,
    pub user_name: Option<String>,
    pub created_at: i64,
    pub file: MessageFile,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedUser {
    pub workspace_id: String,
    pub id: String,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub real_name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_bot: bool,
}

impl CachedUser {
    pub fn preferred_name(&self) -> String {
        for candidate in [&self.display_name, &self.real_name, &self.username] {
            if let Some(name) = candidate {
                let trimmed = name.trim();
                if !trimmed.is_empty() {
                    return trimmed.to_string();
                }
            }
        }
        self.id.clone()
    }
}
