use std::collections::HashMap;

use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models::CachedUser;
use crate::models_extras::SavedLaterItem;
use crate::slack::parsers::parse_message;
use crate::state::AppState;

fn normalize_later_state(raw: Option<&str>) -> String {
    match raw.unwrap_or("saved").to_ascii_lowercase().as_str() {
        "completed" => "completed".to_string(),
        "archived" => "archived".to_string(),
        _ => "in_progress".to_string(),
    }
}

pub fn parse_saved_later_items(
    workspace_id: &str,
    data: &Value,
    users: &HashMap<String, CachedUser>,
) -> Vec<SavedLaterItem> {
    let mut out = Vec::new();
    if let Some(arr) = data.get("saved_items").and_then(Value::as_array) {
        for item in arr {
            let item_type = item
                .get("item_type")
                .and_then(Value::as_str)
                .unwrap_or("message");
            if item_type != "message" {
                continue;
            }
            let Some(channel_id) = item
                .get("item_id")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
            else {
                continue;
            };
            let Some(ts) = item
                .get("ts")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
            else {
                continue;
            };
            let message = item
                .get("message")
                .and_then(|m| parse_message(workspace_id, channel_id, m, users));
            out.push(SavedLaterItem {
                workspace_id: workspace_id.to_string(),
                channel_id: channel_id.to_string(),
                ts: ts.to_string(),
                state: normalize_later_state(item.get("state").and_then(Value::as_str)),
                date_created: item
                    .get("date_created")
                    .and_then(Value::as_i64)
                    .unwrap_or(0),
                date_due: item
                    .get("date_due")
                    .and_then(Value::as_i64)
                    .filter(|&v| v > 0),
                date_completed: item
                    .get("date_completed")
                    .and_then(Value::as_i64)
                    .filter(|&v| v > 0),
                message,
            });
        }
        return out;
    }

    // Fallback: parse `stars.list` items on workspaces without `saved.list`.
    if let Some(arr) = data.get("items").and_then(Value::as_array) {
        for item in arr {
            if item.get("type").and_then(Value::as_str) != Some("message") {
                continue;
            }
            let Some(channel_id) = item.get("channel").and_then(Value::as_str) else {
                continue;
            };
            let Some(msg_val) = item.get("message") else {
                continue;
            };
            let Some(msg) = parse_message(workspace_id, channel_id, msg_val, users) else {
                continue;
            };
            out.push(SavedLaterItem {
                workspace_id: workspace_id.to_string(),
                channel_id: channel_id.to_string(),
                ts: msg.ts.clone(),
                state: "in_progress".to_string(),
                date_created: item
                    .get("date_create")
                    .and_then(Value::as_i64)
                    .unwrap_or(msg.created_at),
                date_due: None,
                date_completed: None,
                message: Some(msg),
            });
        }
    }
    out
}

#[tauri::command]
pub async fn list_saved_later(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<SavedLaterItem>> {
    let client = build_client(&state, &workspace_id)?;
    let users = state
        .db
        .get_users_map(&workspace_id)
        .await
        .unwrap_or_default();

    let resp = match client
        .call(
            "saved.list",
            &[
                ("limit", "50".to_string()),
                ("include_tombstones", "false".to_string()),
            ],
        )
        .await
    {
        Ok(val) => val,
        Err(_) => {
            client
                .call("stars.list", &[("count", "50".to_string())])
                .await?
        }
    };

    Ok(parse_saved_later_items(&workspace_id, &resp, &users))
}

#[tauri::command]
pub async fn update_saved_later(
    workspace_id: String,
    channel_id: String,
    ts: String,
    action: String,
    date_due: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    let mut params = vec![
        ("item_id", channel_id.clone()),
        ("item_type", "message".to_string()),
        ("ts", ts.clone()),
    ];
    if let Some(due) = date_due.filter(|&v| v > 0) {
        params.push(("date_due", due.to_string()));
    }

    let method = match action.as_str() {
        "complete" => "saved.complete",
        "reopen" => "saved.uncomplete",
        "delete" => "saved.delete",
        "archive" => return Ok(()),
        _ => "saved.add",
    };

    if client.call(method, &params).await.is_err() {
        let fallback_method = if action == "delete" {
            "stars.remove"
        } else {
            "stars.add"
        };
        client
            .call(
                fallback_method,
                &[("channel", channel_id), ("timestamp", ts)],
            )
            .await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_saved_list_items_with_states_and_due_dates() {
        let payload = json!({
            "saved_items": [
                {
                    "item_type": "message",
                    "item_id": "C1",
                    "ts": "1700000100.000100",
                    "state": "saved",
                    "date_created": 1700000200,
                    "date_due": 1700009999,
                    "message": { "ts": "1700000100.000100", "text": "Review PR #42", "user": "U1" }
                },
                {
                    "item_type": "message",
                    "item_id": "C1",
                    "ts": "1700000101.000100",
                    "state": "completed",
                    "date_created": 1700000200,
                    "date_completed": 1700005000
                }
            ]
        });
        let items = parse_saved_later_items("T1", &payload, &HashMap::new());
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].state, "in_progress");
        assert_eq!(items[0].date_due, Some(1700009999));
        assert_eq!(
            items[0].message.as_ref().map(|m| m.text.as_str()),
            Some("Review PR #42")
        );
        assert_eq!(items[1].state, "completed");
        assert_eq!(items[1].date_completed, Some(1700005000));
    }
}
