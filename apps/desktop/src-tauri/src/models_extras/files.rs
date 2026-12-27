use serde::{Deserialize, Serialize};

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
pub struct UploadedFileResult {
    pub file_id: String,
    pub title: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportArchiveResult {
    pub path: String,
    pub bytes: u64,
    pub message_count: usize,
    pub format: String,
}
