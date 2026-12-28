use std::{collections::HashSet, future::Future};

use chrono::Utc;
use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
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
        for tab in info
            .pointer(ptr)
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            if !matches!(tab["type"].as_str(), Some("list" | "lists")) {
                continue;
            }
            let Some(id) = tab
                .pointer("/data/file_id")
                .or_else(|| tab.pointer("/data/list_id"))
                .or_else(|| tab.get("file_id"))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
            else {
                continue;
            };
            if seen.insert(id) {
                let label = tab
                    .get("label")
                    .or_else(|| tab.get("title"))
                    .and_then(Value::as_str)
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .unwrap_or("Channel List");
                out.push((id.to_owned(), label.to_owned()));
            }
        }
    }
    out
}

/// Parses Slack `slackLists.items.list` response items into `SlackListItem` records.
pub fn parse_slack_list_items(resp: &Value) -> Vec<SlackListItem> {
    let now = Utc::now().timestamp();
    resp["items"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|item| {
            let id = item["id"]
                .as_str()
                .map(str::trim)
                .filter(|id| !id.is_empty())?;
            let fields = item.get("fields").and_then(Value::as_array);
            let mut title = String::new();
            let mut status = "todo".to_string();
            let mut priority = "medium".to_string();
            let mut assignee = None;
            let mut due_date = None;
            let mut completed = false;
            for cell in fields.into_iter().flatten() {
                let key = cell
                    .get("key")
                    .or_else(|| cell.get("column_id"))
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_ascii_lowercase();
                let text = cell["text"].as_str().unwrap_or("").trim();
                if !text.is_empty() {
                    if key.contains("name") || key.contains("title") || title.is_empty() {
                        title = text.to_string();
                    } else if key.contains("status") {
                        status = normalize_status(text);
                    } else if key.contains("priority") {
                        priority = normalize_priority(text);
                    }
                }
                if let Some(chk) = cell.get("checkbox").and_then(Value::as_bool) {
                    completed = chk;
                    if chk {
                        status = "done".into();
                    }
                }
                if let Some(date) = cell["date"][0].as_str() {
                    due_date = Some(date.to_owned());
                }
                if let Some(user) = cell["user"][0].as_str() {
                    assignee = Some(user.to_owned());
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
                id: id.to_owned(),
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
    let mut refs = match client
        .call("conversations.info", &[("channel", channel_id.clone())])
        .await
    {
        Ok(info) => extract_list_refs_from_channel_info(&info),
        Err(_) => Vec::new(),
    };
    let mut seen: HashSet<_> = refs.iter().map(|(id, _)| id.clone()).collect();
    if let Ok(resp) = client
        .call(
            "files.list",
            &[
                ("channel", channel_id.clone()),
                ("types", "lists".into()),
                ("count", "15".into()),
            ],
        )
        .await
    {
        for file in resp["files"].as_array().into_iter().flatten() {
            if file["filetype"] != "list" && file["mimetype"] != "application/vnd.slack-list" {
                continue;
            }
            let Some(id) = file["id"].as_str().filter(|id| !id.is_empty()) else {
                continue;
            };
            if seen.insert(id.to_owned()) {
                let title = file
                    .get("title")
                    .or_else(|| file.get("name"))
                    .and_then(Value::as_str)
                    .unwrap_or("Channel List");
                refs.push((id.to_owned(), title.to_owned()));
            }
        }
    }

    let now = Utc::now().timestamp();
    let mut boards = Vec::new();
    for (list_id, title) in refs {
        let items = client
            .call("slackLists.items.list", &[("list_id", list_id.clone())])
            .await
            .map(|resp| parse_slack_list_items(&resp))
            .unwrap_or_default();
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
    let mut saved = item;
    saved.status = normalize_status(&saved.status);
    saved.priority = normalize_priority(&saved.priority);
    saved.completed = saved.status == "done" || saved.completed;
    saved.updated_at = Utc::now().timestamp();

    if !list_id.starts_with("local_") {
        let client = build_client(&state, &workspace_id)?;
        saved = upsert_remote_item(list_id, saved, |method, params| async move {
            client.call(method, &params).await
        })
        .await?;
    }
    Ok(saved)
}

async fn upsert_remote_item<F: Future<Output = AppResult<Value>>>(
    list_id: String,
    mut item: SlackListItem,
    call: impl FnOnce(&'static str, Vec<(&'static str, String)>) -> F,
) -> AppResult<SlackListItem> {
    let fields = json!([
        { "key": "name", "text": item.title },
        { "key": "status", "text": item.status },
        { "key": "priority", "text": item.priority },
        { "key": "completed", "checkbox": item.completed }
    ]);
    let mut params = vec![("list_id", list_id), ("initial_fields", fields.to_string())];
    if item.id.starts_with("local_") {
        let response = call("slackLists.items.create", params).await?;
        item.id = response
            .pointer("/item/id")
            .and_then(Value::as_str)
            .filter(|id| !id.trim().is_empty())
            .ok_or_else(|| {
                AppError::Internal("Slack did not return the created list item's ID.".into())
            })?
            .to_owned();
    } else {
        params.push(("id", item.id.clone()));
        call("slackLists.items.update", params).await?;
    }
    Ok(item)
}

#[tauri::command]
pub async fn delete_list_item(
    workspace_id: String,
    list_id: String,
    item_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    if list_id.starts_with("local_") || item_id.starts_with("local_") {
        return Ok(());
    }
    let client = build_client(&state, &workspace_id)?;
    delete_remote_item(list_id, item_id, |method, params| async move {
        client.call(method, &params).await
    })
    .await
}

async fn delete_remote_item<F: Future<Output = AppResult<Value>>>(
    list_id: String,
    item_id: String,
    call: impl FnOnce(&'static str, Vec<(&'static str, String)>) -> F,
) -> AppResult<()> {
    call(
        "slackLists.items.delete",
        vec![("list_id", list_id), ("id", item_id)],
    )
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn propagates_remote_item_mutation_errors() {
        for (id, operation) in [("Rec01", "update"), ("local_1", "create")] {
            let item = parse_slack_list_items(&json!({"items": [{"id": id}]})).remove(0);
            let result = upsert_remote_item("F1".into(), item, |method, params| async move {
                assert_eq!(method, format!("slackLists.items.{operation}"));
                assert_eq!(params.contains(&("id", id.into())), operation == "update");
                Err(AppError::Network("offline".into()))
            })
            .await;
            assert!(matches!(result, Err(AppError::Network(_))));
        }
        let result = delete_remote_item("F1".into(), "Rec01".into(), |method, _| async move {
            assert_eq!(method, "slackLists.items.delete");
            Err(AppError::Network("offline".into()))
        })
        .await;
        assert!(matches!(result, Err(AppError::Network(_))));
    }

    #[test]
    fn extracts_list_tabs_and_parses_slack_list_items() {
        let tabs = json!([
            {"type": "list", "label": "Tasks", "data": {"file_id": "F1"}},
            {"type": "canvas", "data": {"file_id": "F2"}}
        ]);
        let info = json!({"channel": {"properties": {"tabs": tabs}}});
        assert_eq!(
            extract_list_refs_from_channel_info(&info),
            [("F1".to_owned(), "Tasks".to_owned())]
        );
        let fields = json!([
            {"key": "name", "text": "Ship Slack Lists"},
            {"key": "status", "text": "In Progress"},
            {"key": "priority", "text": "High"},
            {"key": "due_date", "date": ["2026-12-30"]},
            {"key": "assignee", "user": ["Alice"]}
        ]);
        let resp =
            json!({"items": [{"id": "Rec01", "date_updated": 1730000000, "fields": fields}]});
        let items = parse_slack_list_items(&resp);
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].title, "Ship Slack Lists");
        assert_eq!(items[0].status, "in_progress");
        assert_eq!(items[0].priority, "high");
        assert_eq!(items[0].due_date.as_deref(), Some("2026-12-30"));
        assert_eq!(items[0].assignee.as_deref(), Some("Alice"));
    }
}
