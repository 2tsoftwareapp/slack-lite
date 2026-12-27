use std::collections::HashSet;

use chrono::Utc;
use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models::{SlackListBoard, SlackListItem};
use crate::state::AppState;

fn normalize_status(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "in_progress" | "in progress" | "doing" | "working" => "in_progress".into(),
        "blocked" | "stuck" | "on hold" => "blocked".into(),
        "done" | "complete" | "completed" | "closed" => "done".into(),
        _ => "todo".into(),
    }
}

fn normalize_priority(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "urgent" | "p0" | "critical" => "urgent".into(),
        "high" | "p1" => "high".into(),
        "low" | "p3" => "low".into(),
        _ => "medium".into(),
    }
}

/// Discovers Slack List references (`(file_id, title)`) from `conversations.info` (`tabs`/`tabz`) and `files.list`.
pub fn extract_list_refs_from_channel_info(info: &Value) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for ptr in ["/channel/properties/tabs", "/channel/properties/tabz"] {
        if let Some(tabs) = info.pointer(ptr).and_then(Value::as_array) {
            for tab in tabs {
                let tab_type = tab.get("type").and_then(Value::as_str).unwrap_or("");
                if !matches!(tab_type, "list" | "lists") {
                    continue;
                }
                let id = tab
                    .pointer("/data/file_id")
                    .or_else(|| tab.pointer("/data/list_id"))
                    .or_else(|| tab.get("file_id"))
                    .and_then(Value::as_str)
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                if let Some(file_id) = id {
                    if seen.insert(file_id.to_string()) {
                        let label = tab
                            .get("label")
                            .or_else(|| tab.get("title"))
                            .and_then(Value::as_str)
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                            .unwrap_or("Channel List")
                            .to_string();
                        out.push((file_id.to_string(), label));
                    }
                }
            }
        }
    }
    out
}

/// Parses Slack `slackLists.items.list` response items into `SlackListItem` records.
pub fn parse_slack_list_items(resp: &Value) -> Vec<SlackListItem> {
    let Some(items) = resp.get("items").and_then(Value::as_array) else {
        return Vec::new();
    };
    let now = Utc::now().timestamp();
    items
        .iter()
        .filter_map(|item| {
            let id = item.get("id").and_then(Value::as_str)?.trim().to_string();
            if id.is_empty() {
                return None;
            }
            let fields = item.get("fields").and_then(Value::as_array);
            let mut title = String::new();
            let mut status = "todo".to_string();
            let mut priority = "medium".to_string();
            let mut assignee = None;
            let mut due_date = None;
            let mut completed = false;

            if let Some(cells) = fields {
                for cell in cells {
                    let key = cell
                        .get("key")
                        .or_else(|| cell.get("column_id"))
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_ascii_lowercase();
                    if let Some(text) = cell.get("text").and_then(Value::as_str).map(str::trim) {
                        if !text.is_empty() {
                            if key.contains("name") || key.contains("title") || title.is_empty() {
                                title = text.to_string();
                            } else if key.contains("status") {
                                status = normalize_status(text);
                            } else if key.contains("priority") {
                                priority = normalize_priority(text);
                            }
                        }
                    }
                    if let Some(chk) = cell.get("checkbox").and_then(Value::as_bool) {
                        completed = chk;
                        if chk {
                            status = "done".into();
                        }
                    }
                    if let Some(date) = cell
                        .get("date")
                        .and_then(Value::as_array)
                        .and_then(|a| a.first())
                        .and_then(Value::as_str)
                    {
                        due_date = Some(date.to_string());
                    }
                    if let Some(user) = cell
                        .get("user")
                        .and_then(Value::as_array)
                        .and_then(|a| a.first())
                        .and_then(Value::as_str)
                    {
                        assignee = Some(user.to_string());
                    }
                }
            }

            if title.is_empty() {
                title = format!("Item {id}");
            }
            let updated_at = item
                .get("date_updated")
                .or_else(|| item.get("date_created"))
                .and_then(Value::as_i64)
                .unwrap_or(now);

            Some(SlackListItem {
                id,
                title,
                status,
                priority,
                assignee,
                due_date,
                completed,
                updated_at,
            })
        })
        .collect()
}

#[tauri::command]
pub async fn list_channel_lists(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<SlackListBoard>> {
    let client = build_client(&state, &workspace_id)?;
    let mut refs = Vec::new();
    let mut seen = HashSet::new();

    if let Ok(info) = client
        .call("conversations.info", &[("channel", channel_id.clone())])
        .await
    {
        for (id, label) in extract_list_refs_from_channel_info(&info) {
            if seen.insert(id.clone()) {
                refs.push((id, label));
            }
        }
    }

    if let Ok(resp) = client
        .call(
            "files.list",
            &[
                ("channel", channel_id.clone()),
                ("types", "lists".to_string()),
                ("count", "15".to_string()),
            ],
        )
        .await
    {
        if let Some(files) = resp.get("files").and_then(Value::as_array) {
            for f in files {
                let filetype = f.get("filetype").and_then(Value::as_str).unwrap_or("");
                let mimetype = f.get("mimetype").and_then(Value::as_str).unwrap_or("");
                if filetype != "list" && mimetype != "application/vnd.slack-list" {
                    continue;
                }
                if let Some(id) = f
                    .get("id")
                    .and_then(Value::as_str)
                    .filter(|s| !s.is_empty())
                {
                    if seen.insert(id.to_string()) {
                        let title = f
                            .get("title")
                            .or_else(|| f.get("name"))
                            .and_then(Value::as_str)
                            .unwrap_or("Channel List")
                            .to_string();
                        refs.push((id.to_string(), title));
                    }
                }
            }
        }
    }

    let now = Utc::now().timestamp();
    let mut boards = Vec::new();
    for (list_id, title) in refs {
        let items = match client
            .call("slackLists.items.list", &[("list_id", list_id.clone())])
            .await
        {
            Ok(resp) => parse_slack_list_items(&resp),
            Err(_) => Vec::new(),
        };
        boards.push(SlackListBoard {
            id: list_id,
            channel_id: channel_id.clone(),
            title,
            items,
            updated_at: now,
            remote_synced: true,
        });
    }
    Ok(boards)
}

#[tauri::command]
pub async fn upsert_list_item(
    workspace_id: String,
    list_id: String,
    item: SlackListItem,
    state: State<'_, AppState>,
) -> AppResult<SlackListItem> {
    let now = Utc::now().timestamp();
    let mut saved = item;
    saved.status = normalize_status(&saved.status);
    saved.priority = normalize_priority(&saved.priority);
    saved.completed = saved.status == "done" || saved.completed;
    saved.updated_at = now;

    if let Ok(client) = build_client(&state, &workspace_id) {
        if !list_id.starts_with("local_") {
            let fields = json!([
                { "key": "name", "text": saved.title },
                { "key": "status", "text": saved.status },
                { "key": "priority", "text": saved.priority },
                { "key": "completed", "checkbox": saved.completed }
            ])
            .to_string();
            let method = if saved.id.starts_with("local_") {
                "slackLists.items.create"
            } else {
                "slackLists.items.update"
            };
            if let Ok(resp) = client
                .call(method, &[("list_id", list_id), ("initial_fields", fields)])
                .await
            {
                if let Some(remote_id) = resp.pointer("/item/id").and_then(Value::as_str) {
                    saved.id = remote_id.to_string();
                }
            }
        }
    }
    Ok(saved)
}

#[tauri::command]
pub async fn delete_list_item(
    workspace_id: String,
    list_id: String,
    item_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    if !list_id.starts_with("local_") && !item_id.starts_with("local_") {
        if let Ok(client) = build_client(&state, &workspace_id) {
            let _ = client
                .call(
                    "slackLists.items.delete",
                    &[("list_id", list_id), ("id", item_id)],
                )
                .await;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn extracts_list_tabs_and_parses_slack_list_items() {
        let info = json!({
            "channel": {
                "properties": {
                    "tabs": [
                        { "type": "list", "label": "Sprint Tracker", "data": { "file_id": "F_LIST_1" } },
                        { "type": "canvas", "label": "Notes", "data": { "file_id": "F_CANVAS_1" } }
                    ]
                }
            }
        });
        let refs = extract_list_refs_from_channel_info(&info);
        assert_eq!(
            refs,
            vec![("F_LIST_1".to_string(), "Sprint Tracker".to_string())]
        );

        let resp = json!({
            "items": [{
                "id": "Rec01",
                "date_updated": 1730000000,
                "fields": [
                    { "key": "name", "text": "Ship Slack Lists" },
                    { "key": "status", "text": "In Progress" },
                    { "key": "priority", "text": "High" },
                    { "key": "due_date", "date": ["2026-12-30"] },
                    { "key": "assignee", "user": ["Alice"] }
                ]
            }]
        });
        let items = parse_slack_list_items(&resp);
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].title, "Ship Slack Lists");
        assert_eq!(items[0].status, "in_progress");
        assert_eq!(items[0].priority, "high");
        assert_eq!(items[0].due_date.as_deref(), Some("2026-12-30"));
        assert_eq!(items[0].assignee.as_deref(), Some("Alice"));
    }
}
