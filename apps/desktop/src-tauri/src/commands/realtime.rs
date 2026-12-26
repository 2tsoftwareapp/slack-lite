use std::collections::HashMap;

use tauri::{AppHandle, State};

use crate::error::{AppError, AppResult};
use crate::models::OutboxItem;
use crate::realtime::RealtimeStatus;
use crate::slack::client::SlackApiClient;
use crate::state::AppState;

fn build_client_for_workspace(
    state: &State<'_, AppState>,
    workspace_id: &str,
) -> AppResult<SlackApiClient> {
    let creds = state
        .cred_store
        .load()?
        .ok_or_else(|| AppError::SessionExpired("missing_credentials".into()))?;
    let token = creds
        .token_for(workspace_id)
        .ok_or_else(|| AppError::SessionExpired("missing_workspace_token".into()))?
        .to_string();
    let cookie_header = creds.cookie_header_for(workspace_id);
    SlackApiClient::new(token, cookie_header, creds.user_agent.clone())
}

#[tauri::command]
pub async fn start_realtime(
    workspace_id: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .realtime
        .start(workspace_id, app, state.cred_store.clone());
    Ok(())
}

#[tauri::command]
pub async fn stop_realtime(state: State<'_, AppState>) -> AppResult<()> {
    state.realtime.stop();
    Ok(())
}

#[tauri::command]
pub async fn get_realtime_status(state: State<'_, AppState>) -> AppResult<RealtimeStatus> {
    Ok(state.realtime.status())
}

#[tauri::command]
pub async fn subscribe_presence(
    user_ids: Vec<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state.realtime.subscribe_presence(user_ids);
    Ok(())
}

#[tauri::command]
pub async fn get_users_presence(
    workspace_id: String,
    user_ids: Vec<String>,
    state: State<'_, AppState>,
) -> AppResult<HashMap<String, String>> {
    let client = build_client_for_workspace(&state, &workspace_id)?;
    let mut results = HashMap::new();
    for uid in user_ids.into_iter().take(25) {
        if uid.trim().is_empty() {
            continue;
        }
        if let Ok(resp) = client
            .call("users.getPresence", &[("user", uid.clone())])
            .await
        {
            if let Some(p) = resp.get("presence").and_then(|v| v.as_str()) {
                results.insert(uid, p.to_string());
            }
        }
    }
    Ok(results)
}

#[tauri::command]
pub async fn set_user_presence(
    workspace_id: String,
    presence: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let normalized = match presence.trim().to_ascii_lowercase().as_str() {
        "auto" | "active" => "auto",
        "away" => "away",
        _ => {
            return Err(AppError::Internal(
                "Presence must be 'auto' or 'away'".into(),
            ))
        }
    };
    let client = build_client_for_workspace(&state, &workspace_id)?;
    client
        .call("users.setPresence", &[("presence", normalized.to_string())])
        .await?;
    Ok(if normalized == "away" {
        "away".to_string()
    } else {
        "active".to_string()
    })
}

#[tauri::command]
pub async fn list_outbox(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<OutboxItem>> {
    state.db.list_outbox(&workspace_id).await
}

#[tauri::command]
pub async fn enqueue_outbox(
    workspace_id: String,
    channel_id: String,
    thread_ts: Option<String>,
    text: String,
    last_error: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<OutboxItem> {
    state
        .db
        .enqueue_outbox(
            &workspace_id,
            &channel_id,
            thread_ts.as_deref(),
            &text,
            last_error.as_deref(),
        )
        .await
}

#[tauri::command]
pub async fn remove_outbox(id: i64, state: State<'_, AppState>) -> AppResult<()> {
    state.db.remove_outbox(id).await
}

#[tauri::command]
pub async fn mark_outbox_error(
    id: i64,
    message: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state.db.mark_outbox_error(id, &message).await
}
