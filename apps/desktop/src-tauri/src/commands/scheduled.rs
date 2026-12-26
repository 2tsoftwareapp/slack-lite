use chrono::Utc;
use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::Message;
use crate::models_extras::ScheduledMessageItem;
use crate::state::AppState;

pub fn parse_scheduled_messages(data: &Value) -> Vec<ScheduledMessageItem> {
    let Some(arr) = data.get("scheduled_messages").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut items = Vec::new();
    for item in arr {
        let Some(id) = item
            .get("id")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let channel_id = item
            .get("channel_id")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let post_at = item.get("post_at").and_then(Value::as_i64).unwrap_or(0);
        let date_created = item
            .get("date_created")
            .and_then(Value::as_i64)
            .unwrap_or(0);
        let text = item
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        items.push(ScheduledMessageItem {
            id: id.to_string(),
            channel_id,
            post_at,
            date_created,
            text,
        });
    }
    items.sort_by_key(|m| m.post_at);
    items
}

#[tauri::command]
pub async fn list_scheduled_messages(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<ScheduledMessageItem>> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call("chat.scheduledMessages.list", &[("limit", "100".into())])
        .await?;
    Ok(parse_scheduled_messages(&resp))
}

#[tauri::command]
pub async fn delete_scheduled_message(
    workspace_id: String,
    channel_id: String,
    scheduled_message_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "chat.deleteScheduledMessage",
            &[
                ("channel", channel_id),
                ("scheduled_message_id", scheduled_message_id),
            ],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn reschedule_message(
    workspace_id: String,
    channel_id: String,
    scheduled_message_id: String,
    text: String,
    post_at: i64,
    state: State<'_, AppState>,
) -> AppResult<ScheduledMessageItem> {
    let clean = text.trim();
    if clean.is_empty() {
        return Err(AppError::Internal("Message text is required.".into()));
    }
    if post_at <= Utc::now().timestamp() {
        return Err(AppError::Internal(
            "Scheduled time must be in the future.".into(),
        ));
    }
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "chat.deleteScheduledMessage",
            &[
                ("channel", channel_id.clone()),
                ("scheduled_message_id", scheduled_message_id),
            ],
        )
        .await?;
    let created = client
        .schedule_message(&channel_id, clean, post_at, None)
        .await?;
    Ok(ScheduledMessageItem {
        id: created.scheduled_message_id,
        channel_id,
        post_at: created.post_at,
        date_created: Utc::now().timestamp(),
        text: clean.to_string(),
    })
}

#[tauri::command]
pub async fn send_scheduled_now(
    workspace_id: String,
    channel_id: String,
    scheduled_message_id: String,
    text: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let clean = text.trim();
    if clean.is_empty() {
        return Err(AppError::Internal("Message text is required.".into()));
    }
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "chat.deleteScheduledMessage",
            &[
                ("channel", channel_id.clone()),
                ("scheduled_message_id", scheduled_message_id),
            ],
        )
        .await?;
    client
        .call(
            "chat.postMessage",
            &[("channel", channel_id), ("text", clean.to_string())],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn list_sent_messages(
    workspace_id: String,
    user_id: String,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<Vec<Message>> {
    let uid = user_id.trim();
    if uid.is_empty() {
        return Ok(Vec::new());
    }
    state
        .db
        .list_sent_messages(&workspace_id, uid, limit.unwrap_or(100).clamp(1, 300))
        .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_and_sorts_scheduled_messages_soonest_first() {
        let payload = json!({
            "scheduled_messages": [
                { "id": "Q2", "channel_id": "C1", "post_at": 1800000200, "date_created": 1700000000, "text": "Later" },
                { "id": "Q1", "channel_id": "C2", "post_at": 1800000100, "date_created": 1700000000, "text": "Sooner" }
            ]
        });
        let items = parse_scheduled_messages(&payload);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].id, "Q1");
        assert_eq!(items[0].text, "Sooner");
        assert_eq!(items[1].id, "Q2");
    }
}
