use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models_extras::ReminderItem;
use crate::state::AppState;

pub fn parse_reminders(data: &Value) -> Vec<ReminderItem> {
    let Some(arr) = data.get("reminders").and_then(Value::as_array) else {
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
        let text = item
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .to_string();
        let time = item.get("time").and_then(Value::as_i64).unwrap_or(0);
        let complete_ts = item
            .get("complete_ts")
            .and_then(Value::as_i64)
            .filter(|&v| v > 0);
        let recurring = item
            .get("recurring")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        items.push(ReminderItem {
            id: id.to_string(),
            text,
            time,
            complete_ts,
            recurring,
        });
    }
    items.sort_by_key(|r| (r.complete_ts.is_some(), r.time));
    items
}

#[tauri::command]
pub async fn list_reminders(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<ReminderItem>> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client.call("reminders.list", &[]).await?;
    Ok(parse_reminders(&resp))
}

#[tauri::command]
pub async fn complete_reminder(
    workspace_id: String,
    reminder_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call("reminders.complete", &[("reminder", reminder_id)])
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn delete_reminder(
    workspace_id: String,
    reminder_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call("reminders.delete", &[("reminder", reminder_id)])
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn snooze_reminder(
    workspace_id: String,
    reminder_id: String,
    text: String,
    new_time: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "reminders.add",
            &[
                ("text", text.trim().to_string()),
                ("time", new_time.trim().to_string()),
            ],
        )
        .await?;
    let _ = client
        .call("reminders.delete", &[("reminder", reminder_id)])
        .await;
    Ok(resp
        .pointer("/reminder/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_and_sorts_active_reminders_before_completed() {
        let payload = json!({
            "reminders": [
                { "id": "Rm2", "text": "Done task", "time": 1700000100, "complete_ts": 1700000200, "recurring": false },
                { "id": "Rm3", "text": "Later task", "time": 1700005000, "complete_ts": 0, "recurring": false },
                { "id": "Rm1", "text": "Soon task", "time": 1700001000, "complete_ts": 0, "recurring": true }
            ]
        });
        let list = parse_reminders(&payload);
        assert_eq!(
            list.iter().map(|r| r.id.as_str()).collect::<Vec<_>>(),
            vec!["Rm1", "Rm3", "Rm2"]
        );
        assert!(list[0].recurring);
        assert!(list[2].complete_ts.is_some());
    }
}
