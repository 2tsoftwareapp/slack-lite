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
pub struct OutboxItem {
    pub id: i64,
    pub workspace_id: String,
    pub channel_id: String,
    pub thread_ts: Option<String>,
    pub text: String,
    pub queued_at: i64,
    pub last_error: Option<String>,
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
