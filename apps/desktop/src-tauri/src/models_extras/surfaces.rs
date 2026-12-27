use serde::{Deserialize, Serialize};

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
