use std::collections::HashSet;

use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::{WorkflowShortcut, WorkflowTriggerResult};
use crate::state::AppState;

/// Extracts featured channel workflows from Slack's `workflows.featured.list` response.
pub fn parse_featured_workflows(resp: &Value, channel_id: &str) -> Vec<WorkflowShortcut> {
    let mut out = Vec::new();
    let Some(featured) = resp.get("featured_workflows").and_then(Value::as_array) else {
        return out;
    };
    for entry in featured {
        let Some(triggers) = entry.get("triggers").and_then(Value::as_array) else {
            continue;
        };
        for t in triggers {
            let Some(id) = t
                .get("id")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
            else {
                continue;
            };
            let title = t
                .get("title")
                .or_else(|| t.get("name"))
                .and_then(Value::as_str)
                .unwrap_or("Workflow")
                .to_string();
            out.push(WorkflowShortcut {
                id: id.to_string(),
                title,
                description: t
                    .get("description")
                    .and_then(Value::as_str)
                    .filter(|s| !s.trim().is_empty())
                    .map(str::to_string),
                channel_id: Some(channel_id.to_string()),
                trigger_url: t
                    .get("shortcut_url")
                    .or_else(|| t.get("url"))
                    .and_then(Value::as_str)
                    .map(str::to_string),
                app_name: t
                    .pointer("/workflow/app_name")
                    .and_then(Value::as_str)
                    .map(str::to_string),
                is_featured: true,
            });
        }
    }
    out
}

/// Extracts Slack workflow shortcuts pinned in `bookmarks.list` (`/shortcuts/` or `/workflows/`).
pub fn parse_workflow_bookmarks(resp: &Value, channel_id: &str) -> Vec<WorkflowShortcut> {
    let mut out = Vec::new();
    let Some(bookmarks) = resp.get("bookmarks").and_then(Value::as_array) else {
        return out;
    };
    for b in bookmarks {
        let link = b.get("link").and_then(Value::as_str).unwrap_or("");
        let btype = b.get("type").and_then(Value::as_str).unwrap_or("");
        let is_workflow =
            btype == "workflow" || link.contains("/shortcuts/") || link.contains("/workflows/");
        if !is_workflow {
            continue;
        }
        let id = b
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or(link)
            .to_string();
        let title = b
            .get("title")
            .and_then(Value::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Workflow shortcut")
            .to_string();
        out.push(WorkflowShortcut {
            id,
            title,
            description: None,
            channel_id: Some(channel_id.to_string()),
            trigger_url: (!link.is_empty()).then(|| link.to_string()),
            app_name: Some("Workflow Builder".into()),
            is_featured: false,
        });
    }
    out
}

#[tauri::command]
pub async fn list_channel_workflows(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<WorkflowShortcut>> {
    let client = build_client(&state, &workspace_id)?;
    let mut all = Vec::new();
    let mut seen = HashSet::new();

    let channel_ids = json!([channel_id]).to_string();
    if let Ok(resp) = client
        .call("workflows.featured.list", &[("channel_ids", channel_ids)])
        .await
    {
        for w in parse_featured_workflows(&resp, &channel_id) {
            if seen.insert(w.id.clone()) {
                all.push(w);
            }
        }
    }

    if let Ok(resp) = client
        .call("bookmarks.list", &[("channel_id", channel_id.clone())])
        .await
    {
        for w in parse_workflow_bookmarks(&resp, &channel_id) {
            if seen.insert(w.id.clone()) {
                all.push(w);
            }
        }
    }

    Ok(all)
}

#[tauri::command]
pub async fn trigger_workflow_shortcut(
    workspace_id: String,
    channel_id: String,
    workflow_id: String,
    trigger_url: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<WorkflowTriggerResult> {
    let execution = if workflow_id.starts_with("local_") {
        Err(AppError::Internal(
            "This workflow needs a valid HTTPS shortcut URL.".into(),
        ))
    } else {
        match build_client(&state, &workspace_id) {
            Ok(client) => {
                client
                    .call(
                        "workflows.triggers.execute",
                        &[("trigger_id", workflow_id), ("channel_id", channel_id)],
                    )
                    .await
            }
            Err(error) => Err(error),
        }
    };
    workflow_trigger_result(execution, trigger_url)
}

fn workflow_trigger_result(
    execution: AppResult<Value>,
    trigger_url: Option<String>,
) -> AppResult<WorkflowTriggerResult> {
    match execution {
        Ok(_) => Ok(WorkflowTriggerResult {
            ok: true,
            message: "Workflow triggered in Slack.".into(),
            opened_url: None,
        }),
        Err(error) => match trigger_url.filter(|url| url.starts_with("https://")) {
            Some(url) => Ok(WorkflowTriggerResult {
                ok: true,
                message: "Opening workflow shortcut in Slack…".into(),
                opened_url: Some(url),
            }),
            None => Err(error),
        },
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn failed_workflow_execution_requires_a_shortcut_url() {
        let failure = || AppError::SlackApi {
            method: "workflows.triggers.execute".into(),
            code: "trigger_not_found".into(),
            hint: None,
        };
        for url in [None, Some("http://example.com".into())] {
            let result = workflow_trigger_result(Err(failure()), url);
            assert!(
                matches!(result, Err(AppError::SlackApi { code, .. }) if code == "trigger_not_found")
            );
        }
        let url = "https://acme.slack.com/shortcuts/Ft01/abc";
        let result = workflow_trigger_result(Err(failure()), Some(url.into())).unwrap();
        assert_eq!(result.opened_url.as_deref(), Some(url));
    }

    #[test]
    fn parses_featured_workflows_and_workflow_bookmarks() {
        let featured = json!({
            "featured_workflows": [{
                "channel_id": "C1",
                "triggers": [{
                    "id": "Ft01",
                    "title": "Deploy Production",
                    "description": "Triggers release checklist",
                    "shortcut_url": "https://acme.slack.com/shortcuts/Ft01/abc"
                }]
            }]
        });
        let list = parse_featured_workflows(&featured, "C1");
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "Ft01");
        assert!(list[0].is_featured);

        let bookmarks = json!({
            "bookmarks": [
                { "id": "Bk1", "title": "Incident Intake", "link": "https://acme.slack.com/shortcuts/Ft02/xyz" },
                { "id": "Bk2", "title": "Docs", "link": "https://example.com/docs" }
            ]
        });
        let bms = parse_workflow_bookmarks(&bookmarks, "C1");
        assert_eq!(bms.len(), 1);
        assert_eq!(bms[0].title, "Incident Intake");
    }
}
