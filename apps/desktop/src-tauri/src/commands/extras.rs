use std::collections::HashMap;

use tauri::State;

use crate::error::AppResult;
use crate::models::{
    ChannelBookmark, ChannelPin, ScheduledMessageResult, UploadedFileResult, UserDndInfo,
    WorkspaceFileItem,
};
use crate::state::AppState;

#[tauri::command]
pub async fn list_pins(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
) -> AppResult<Vec<ChannelPin>> {
    state.provider.list_pins(&workspace_id, &channel_id).await
}

#[tauri::command]
pub async fn add_pin(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    ts: String,
) -> AppResult<()> {
    state
        .provider
        .add_pin(&workspace_id, &channel_id, &ts)
        .await
}

#[tauri::command]
pub async fn remove_pin(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    ts: String,
) -> AppResult<()> {
    state
        .provider
        .remove_pin(&workspace_id, &channel_id, &ts)
        .await
}

#[tauri::command]
pub async fn list_bookmarks(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
) -> AppResult<Vec<ChannelBookmark>> {
    state
        .provider
        .list_bookmarks(&workspace_id, &channel_id)
        .await
}

#[tauri::command]
pub async fn list_custom_emojis(
    state: State<'_, AppState>,
    workspace_id: String,
) -> AppResult<HashMap<String, String>> {
    state.provider.list_custom_emojis(&workspace_id).await
}

#[tauri::command]
pub async fn get_user_dnd(
    state: State<'_, AppState>,
    workspace_id: String,
    user_id: String,
) -> AppResult<UserDndInfo> {
    state.provider.get_user_dnd(&workspace_id, &user_id).await
}

#[tauri::command]
pub async fn schedule_message(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    text: String,
    post_at: i64,
    thread_ts: Option<String>,
) -> AppResult<ScheduledMessageResult> {
    state
        .provider
        .schedule_message(&workspace_id, &channel_id, &text, post_at, thread_ts)
        .await
}

#[tauri::command]
pub async fn upload_file_bytes(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    file_name: String,
    bytes: Vec<u8>,
    comment: Option<String>,
    thread_ts: Option<String>,
) -> AppResult<UploadedFileResult> {
    state
        .provider
        .upload_file_bytes(
            &workspace_id,
            &channel_id,
            &file_name,
            bytes,
            comment,
            thread_ts,
        )
        .await
}

#[tauri::command]
pub async fn list_channel_files(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    limit: Option<i64>,
) -> AppResult<Vec<WorkspaceFileItem>> {
    let all = state
        .db
        .list_workspace_files(&workspace_id, limit.unwrap_or(200))
        .await?;
    Ok(all
        .into_iter()
        .filter(|item| item.channel_id == channel_id)
        .collect())
}

#[tauri::command]
pub async fn send_desktop_notification(
    title: String,
    body: String,
    subtitle: Option<String>,
    sound: Option<bool>,
) -> AppResult<()> {
    let play_sound = sound.unwrap_or(true);
    tokio::task::spawn_blocking(move || {
        crate::notifications::send_native_notification(
            &title,
            &body,
            subtitle.as_deref(),
            play_sound,
        )
    })
    .await
    .map_err(|e| crate::error::AppError::Internal(format!("Notification task failed: {e}")))?
}

#[tauri::command]
pub async fn set_channel_topic(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    topic: String,
) -> AppResult<String> {
    state
        .provider
        .set_channel_topic(&workspace_id, &channel_id, &topic)
        .await
}

#[tauri::command]
pub async fn set_channel_purpose(
    state: State<'_, AppState>,
    workspace_id: String,
    channel_id: String,
    purpose: String,
) -> AppResult<String> {
    state
        .provider
        .set_channel_purpose(&workspace_id, &channel_id, &purpose)
        .await
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDropFile {
    pub name: String,
    pub bytes: Vec<u8>,
}

const MAX_LOCAL_DROP_BYTES: u64 = 50 * 1024 * 1024;

#[tauri::command]
pub async fn read_local_file_for_upload(path: String) -> AppResult<LocalDropFile> {
    let pb = std::path::PathBuf::from(path.trim());
    let meta = tokio::fs::metadata(&pb)
        .await
        .map_err(|e| crate::error::AppError::Internal(format!("Could not read file: {e}")))?;
    if !meta.is_file() {
        return Err(crate::error::AppError::Internal(
            "Only regular files can be attached.".into(),
        ));
    }
    if meta.len() > MAX_LOCAL_DROP_BYTES {
        return Err(crate::error::AppError::Internal(
            "File exceeds 50 MB upload limit.".into(),
        ));
    }
    let bytes = tokio::fs::read(&pb)
        .await
        .map_err(|e| crate::error::AppError::Internal(format!("Could not read file: {e}")))?;
    let name = pb
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("attachment.bin")
        .to_string();
    Ok(LocalDropFile { name, bytes })
}
