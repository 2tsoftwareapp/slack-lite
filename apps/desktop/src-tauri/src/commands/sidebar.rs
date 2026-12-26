use tauri::State;

use crate::error::AppResult;
use crate::models::{CachedUser, Conversation, DraftItem, Message, WorkspaceFileItem};
use crate::state::AppState;

#[tauri::command]
pub async fn mark_channel_read(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .provider
        .mark_channel_read(&workspace_id, &channel_id)
        .await
}

#[tauri::command]
pub async fn leave_channel(
    workspace_id: String,
    channel_id: String,
    is_dm: bool,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .provider
        .leave_channel(&workspace_id, &channel_id, is_dm)
        .await
}

#[tauri::command]
pub async fn browse_channels(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<Conversation>> {
    state.provider.browse_channels(&workspace_id).await
}

#[tauri::command]
pub async fn join_channel(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Conversation> {
    state
        .provider
        .join_channel(&workspace_id, &channel_id)
        .await
}

#[tauri::command]
pub async fn list_workspace_users(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<CachedUser>> {
    state.provider.list_workspace_users(&workspace_id).await
}

#[tauri::command]
pub async fn open_dm(
    workspace_id: String,
    user_id: String,
    state: State<'_, AppState>,
) -> AppResult<Conversation> {
    state.provider.open_dm(&workspace_id, &user_id).await
}

#[tauri::command]
pub async fn list_drafts(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<DraftItem>> {
    state.db.list_drafts(&workspace_id).await
}

#[tauri::command]
pub async fn save_draft(
    workspace_id: String,
    channel_id: String,
    text: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state.db.save_draft(&workspace_id, &channel_id, &text).await
}

#[tauri::command]
pub async fn list_threads_overview(
    workspace_id: String,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<Vec<Message>> {
    state
        .db
        .list_threads_overview(&workspace_id, limit.unwrap_or(80).clamp(1, 200))
        .await
}

#[tauri::command]
pub async fn list_workspace_files(
    workspace_id: String,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<Vec<WorkspaceFileItem>> {
    state
        .db
        .list_workspace_files(&workspace_id, limit.unwrap_or(100).clamp(1, 300))
        .await
}
