use std::collections::HashMap;

use tauri::{AppHandle, Emitter, Manager, State};

use crate::error::AppResult;
use crate::models::{
    ChannelBookmark, ChannelPin, NotificationJumpTarget, ScheduledMessageResult,
    UploadedFileResult, UserDndInfo, WorkspaceFileItem,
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
    app: AppHandle,
    title: String,
    body: String,
    subtitle: Option<String>,
    sound: Option<bool>,
    target: Option<NotificationJumpTarget>,
) -> AppResult<()> {
    let play_sound = sound.unwrap_or(true);
    #[cfg(target_os = "linux")]
    let app_for_click = app.clone();
    #[cfg(not(target_os = "linux"))]
    let _ = (&app, &target);

    tokio::task::spawn_blocking(move || {
        #[cfg(target_os = "linux")]
        {
            let clean_title: String = title.trim().chars().take(120).collect();
            let clean_body: String = body.trim().chars().take(240).collect();
            if let Ok(output) = std::process::Command::new("notify-send")
                .args([
                    "--app-name=SlackLite",
                    "--action=default=Open",
                    &clean_title,
                    &clean_body,
                ])
                .output()
            {
                let clicked = String::from_utf8_lossy(&output.stdout).trim() == "default";
                if clicked {
                    focus_window_and_emit(&app_for_click, target);
                }
                return Ok(());
            }
        }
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

fn focus_window_and_emit(app: &AppHandle, target: Option<NotificationJumpTarget>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
    if let Some(payload) = target {
        let _ = app.emit("slack:notification-click", payload);
    }
}

#[tauri::command]
pub async fn focus_main_window(app: AppHandle) -> AppResult<()> {
    focus_window_and_emit(&app, None);
    Ok(())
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
