use std::path::PathBuf;

use tauri::State;

use crate::error::AppResult;
use crate::models::{
    Conversation, DownloadedFile, FilePreviewData, Message, MessagePage, Workspace,
};
use crate::state::AppState;

#[tauri::command]
pub async fn list_workspaces(state: State<'_, AppState>) -> AppResult<Vec<Workspace>> {
    state.provider.get_workspaces().await
}

#[tauri::command]
pub async fn set_active_workspace(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Workspace> {
    state.db.set_active_workspace(&workspace_id).await
}

#[tauri::command]
pub async fn list_conversations(
    workspace_id: String,
    force_refresh: Option<bool>,
    state: State<'_, AppState>,
) -> AppResult<Vec<Conversation>> {
    state
        .provider
        .get_conversations(&workspace_id, force_refresh.unwrap_or(false))
        .await
}

#[tauri::command]
pub async fn get_messages(
    workspace_id: String,
    channel_id: String,
    cursor: Option<String>,
    limit: Option<u32>,
    force_refresh: Option<bool>,
    state: State<'_, AppState>,
) -> AppResult<MessagePage> {
    state
        .provider
        .get_messages(
            &workspace_id,
            &channel_id,
            cursor,
            limit.unwrap_or(50),
            force_refresh.unwrap_or(false),
        )
        .await
}

#[tauri::command]
pub async fn get_messages_around(
    workspace_id: String,
    channel_id: String,
    target_ts: String,
    limit: Option<u32>,
    state: State<'_, AppState>,
) -> AppResult<MessagePage> {
    state
        .provider
        .get_messages_around(&workspace_id, &channel_id, &target_ts, limit.unwrap_or(50))
        .await
}

#[tauri::command]
pub async fn send_message(
    workspace_id: String,
    channel_id: String,
    text: String,
    thread_ts: Option<String>,
    reply_broadcast: Option<bool>,
    state: State<'_, AppState>,
) -> AppResult<Message> {
    state
        .provider
        .send_message(
            &workspace_id,
            &channel_id,
            &text,
            thread_ts,
            reply_broadcast.unwrap_or(false),
        )
        .await
}

#[tauri::command]
pub async fn edit_message(
    workspace_id: String,
    channel_id: String,
    ts: String,
    text: String,
    state: State<'_, AppState>,
) -> AppResult<Message> {
    state
        .provider
        .edit_message(&workspace_id, &channel_id, &ts, &text)
        .await
}

#[tauri::command]
pub async fn delete_message(
    workspace_id: String,
    channel_id: String,
    ts: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .provider
        .delete_message(&workspace_id, &channel_id, &ts)
        .await
}

#[tauri::command]
pub async fn add_reaction(
    workspace_id: String,
    channel_id: String,
    ts: String,
    name: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .provider
        .add_reaction(&workspace_id, &channel_id, &ts, &name)
        .await
}

#[tauri::command]
pub async fn get_thread(
    workspace_id: String,
    channel_id: String,
    thread_ts: String,
    cursor: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<MessagePage> {
    state
        .provider
        .get_thread(&workspace_id, &channel_id, &thread_ts, cursor)
        .await
}

#[tauri::command]
pub async fn search_messages(
    workspace_id: String,
    query: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<Message>> {
    state.provider.search_messages(&workspace_id, &query).await
}

/// Instant search over the full local SQLite archive (works offline, includes >90-day history).
#[tauri::command]
pub async fn search_local_messages(
    workspace_id: String,
    query: String,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<Vec<Message>> {
    state
        .db
        .search_cached_messages(&workspace_id, &query, limit.unwrap_or(100).clamp(1, 500))
        .await
}

fn sanitize_download_name(file_name: &str) -> String {
    let cleaned: String = file_name
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
                '_'
            } else {
                c
            }
        })
        .collect();
    let trimmed = cleaned.trim().trim_start_matches('.');
    if trimmed.is_empty() {
        "attachment".to_string()
    } else {
        trimmed.to_string()
    }
}

fn slacklite_downloads_dir() -> PathBuf {
    dirs::download_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("SlackLite")
}

#[tauri::command]
pub async fn download_file(
    workspace_id: String,
    file_url: String,
    file_name: String,
    state: State<'_, AppState>,
) -> AppResult<DownloadedFile> {
    let destination = slacklite_downloads_dir().join(sanitize_download_name(&file_name));
    state
        .provider
        .download_file(&workspace_id, &file_url, &destination)
        .await
}

#[tauri::command]
pub async fn reveal_in_file_manager(path: String) -> AppResult<()> {
    let target = PathBuf::from(path.trim());
    let allowed_root = slacklite_downloads_dir()
        .canonicalize()
        .map_err(|e| crate::error::AppError::Internal(format!("Downloads folder missing: {e}")))?;
    let canonical = target
        .canonicalize()
        .map_err(|e| crate::error::AppError::Internal(format!("File not found: {e}")))?;
    if !canonical.starts_with(&allowed_root) {
        return Err(crate::error::AppError::Internal(
            "Refused to reveal file outside SlackLite downloads folder.".into(),
        ));
    }

    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open")
        .args(["-R", &canonical.to_string_lossy()])
        .status();

    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("explorer")
        .arg(format!("/select,{}", canonical.to_string_lossy()))
        .status();

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    let status = std::process::Command::new("xdg-open")
        .arg(canonical.parent().unwrap_or(&allowed_root))
        .status();

    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(s) => Err(crate::error::AppError::Internal(format!(
            "File manager exited with status {s}"
        ))),
        Err(e) => Err(crate::error::AppError::Internal(format!(
            "Could not open file manager: {e}"
        ))),
    }
}

#[tauri::command]
pub async fn fetch_file_preview(
    workspace_id: String,
    file_url: String,
    state: State<'_, AppState>,
) -> AppResult<FilePreviewData> {
    state
        .provider
        .fetch_file_preview(&workspace_id, &file_url)
        .await
}

#[tauri::command]
pub async fn set_channel_starred(
    workspace_id: String,
    channel_id: String,
    starred: bool,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .provider
        .set_channel_starred(&workspace_id, &channel_id, starred)
        .await
}
