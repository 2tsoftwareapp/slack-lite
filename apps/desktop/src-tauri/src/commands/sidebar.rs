use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::{CachedUser, Conversation, DraftItem, Message, WorkspaceFileItem};
use crate::state::AppState;

/// Computes the `conversations.mark` timestamp just before `message_ts` so `message_ts`
/// and all newer messages become unread on Slack.
pub fn resolve_unread_cursor(message_ts: &str, previous_ts: Option<&str>) -> AppResult<String> {
    if let Some(prev) = previous_ts.map(str::trim).filter(|s| !s.is_empty()) {
        return Ok(prev.to_string());
    }
    let trimmed = message_ts.trim();
    let (secs_str, frac_str) = trimmed.split_once('.').unwrap_or((trimmed, "000000"));
    let secs: i64 = secs_str
        .parse()
        .map_err(|_| AppError::Internal("Invalid Slack message timestamp.".into()))?;
    let frac: i64 = frac_str
        .chars()
        .take(6)
        .collect::<String>()
        .parse()
        .unwrap_or(0);
    let total_micros = secs * 1_000_000 + frac;
    if total_micros <= 0 {
        return Ok("0.000000".to_string());
    }
    let before = total_micros - 1;
    Ok(format!("{}.{:06}", before / 1_000_000, before % 1_000_000))
}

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
pub async fn mark_channel_unread(
    workspace_id: String,
    channel_id: String,
    message_ts: String,
    previous_ts: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cursor_ts = resolve_unread_cursor(&message_ts, previous_ts.as_deref())?;
    let client = build_client(&state, &workspace_id)?;
    client.mark_conversation(&channel_id, &cursor_ts).await?;
    state
        .db
        .mark_conversation_unread(&workspace_id, &channel_id)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_unread_cursor_from_previous_ts_or_decrements_microsecond() {
        assert_eq!(
            resolve_unread_cursor("1700000000.000100", Some("1699999999.000050")).unwrap(),
            "1699999999.000050"
        );
        assert_eq!(
            resolve_unread_cursor("1700000000.000100", None).unwrap(),
            "1700000000.000099"
        );
        assert_eq!(
            resolve_unread_cursor("1700000000.000000", None).unwrap(),
            "1699999999.999999"
        );
        assert!(resolve_unread_cursor("not-a-ts", None).is_err());
    }
}
