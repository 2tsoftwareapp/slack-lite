use std::collections::HashSet;

use chrono::Utc;
use serde_json::{json, Value};
use tauri::State;

use crate::commands::canvas_html::canvas_html_to_markdown;
use crate::commands::canvas_resolve::{
    extract_canvases_from_bookmarks, extract_canvases_from_channel_info,
    extract_canvases_from_list, CanvasCandidate,
};
use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models::CanvasDocument;
use crate::slack::client::SlackApiClient;
use crate::state::AppState;

const MAX_CANVAS_BYTES: usize = 4 * 1024 * 1024;
const MAX_CANVASES_PER_CHANNEL: usize = 12;

pub fn build_canvas_create_content(markdown: &str) -> Value {
    json!({
        "type": "markdown",
        "markdown": markdown,
    })
}

pub fn build_canvas_edit_changes(markdown: &str) -> Value {
    json!([
        {
            "operation": "replace",
            "document_content": {
                "type": "markdown",
                "markdown": markdown,
            }
        }
    ])
}

async fn resolve_channel_canvases(
    client: &SlackApiClient,
    channel_id: &str,
) -> Vec<CanvasCandidate> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();

    // 1. Channel properties (`tabs`/`tabz`, `canvas`, `meeting_notes`).
    if let Ok(info) = client
        .call("conversations.info", &[("channel", channel_id.to_string())])
        .await
    {
        extract_canvases_from_channel_info(&info, &mut out, &mut seen);
    }

    // 2. Channel bookmarks (pinned Canvas tabs / `/docs/T.../F...` links).
    if let Ok(resp) = client
        .call("bookmarks.list", &[("channel_id", channel_id.to_string())])
        .await
    {
        extract_canvases_from_bookmarks(&resp, &mut out, &mut seen);
    }

    // 3. `files.list` with `types=spaces` & hidden files included.
    if let Ok(resp) = client
        .call(
            "files.list",
            &[
                ("channel", channel_id.to_string()),
                ("types", "spaces".to_string()),
                ("show_files_hidden_by_limit", "true".to_string()),
                ("count", "20".to_string()),
            ],
        )
        .await
    {
        extract_canvases_from_list(&resp, &mut out, &mut seen);
    }

    // 4. Unfiltered `files.list` for recent channel files if we still have few results.
    if out.iter().all(|c| c.is_empty_hint) {
        if let Ok(resp) = client
            .call(
                "files.list",
                &[
                    ("channel", channel_id.to_string()),
                    ("show_files_hidden_by_limit", "true".to_string()),
                    ("count", "50".to_string()),
                ],
            )
            .await
        {
            extract_canvases_from_list(&resp, &mut out, &mut seen);
        }
    }

    // 5. `search.files` fallback (finds canvases in DMs & channels omitted by `files.list`).
    if out.iter().all(|c| c.is_empty_hint) {
        for query in [
            format!("in:{channel_id} type:canvases"),
            format!("in:{channel_id} is:canvas"),
        ] {
            if let Ok(resp) = client
                .call(
                    "search.files",
                    &[
                        ("query", query),
                        ("sort", "timestamp".to_string()),
                        ("sort_dir", "desc".to_string()),
                        ("count", "10".to_string()),
                    ],
                )
                .await
            {
                extract_canvases_from_list(&resp, &mut out, &mut seen);
                if !out.iter().all(|c| c.is_empty_hint) {
                    break;
                }
            }
        }
    }

    out.truncate(MAX_CANVASES_PER_CHANNEL);
    out
}

async fn load_canvas_document(
    client: &SlackApiClient,
    channel_id: &str,
    cand: &CanvasCandidate,
) -> Option<CanvasDocument> {
    let file_resp = client
        .call("files.info", &[("file", cand.file_id.clone())])
        .await
        .ok();

    let file_obj = file_resp
        .as_ref()
        .and_then(|r| r.get("file"))
        .or(cand.fallback_file.as_ref())?;

    let title = cand
        .label
        .clone()
        .or_else(|| {
            file_obj
                .get("title")
                .or_else(|| file_obj.get("name"))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
        })
        .unwrap_or_else(|| "Canvas".to_string());

    let mut markdown = String::new();
    for url_key in ["url_private_download", "url_private"] {
        if let Some(url) = file_obj
            .get(url_key)
            .and_then(Value::as_str)
            .filter(|s| !s.trim().is_empty())
        {
            match client.fetch_slack_text(url, MAX_CANVAS_BYTES).await {
                Ok(raw) => {
                    let converted = canvas_html_to_markdown(&raw);
                    if !converted.trim().is_empty() {
                        markdown = converted;
                        break;
                    }
                }
                Err(err) => {
                    tracing::warn!("Canvas {} download via {url_key} failed: {err}", cand.file_id);
                }
            }
        }
    }

    if markdown.trim().is_empty() {
        let fallback_raw = file_resp
            .as_ref()
            .and_then(|r| r.get("content").and_then(Value::as_str))
            .or_else(|| file_obj.get("preview").and_then(Value::as_str))
            .unwrap_or("");
        markdown = canvas_html_to_markdown(fallback_raw);
    }

    if cand.is_empty_hint && markdown.trim().is_empty() {
        return None;
    }

    let updated_at = file_obj
        .get("updated")
        .or_else(|| file_obj.get("timestamp"))
        .and_then(Value::as_i64)
        .unwrap_or_else(|| Utc::now().timestamp());

    Some(CanvasDocument {
        id: cand.file_id.clone(),
        channel_id: Some(channel_id.to_string()),
        title,
        markdown,
        updated_at,
        remote_synced: true,
    })
}

/// Lists all canvases attached to a channel or DM (including custom named canvas tabs).
#[tauri::command]
pub async fn list_channel_canvases(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<CanvasDocument>> {
    let client = build_client(&state, &workspace_id)?;
    let candidates = resolve_channel_canvases(&client, &channel_id).await;
    let mut docs = Vec::new();
    for cand in &candidates {
        if let Some(doc) = load_canvas_document(&client, &channel_id, cand).await {
            docs.push(doc);
        }
    }
    Ok(docs)
}

#[tauri::command]
pub async fn get_channel_canvas(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Option<CanvasDocument>> {
    let docs = list_channel_canvases(workspace_id, channel_id, state).await?;
    Ok(docs.into_iter().next())
}

#[tauri::command]
pub async fn save_channel_canvas(
    workspace_id: String,
    channel_id: String,
    canvas_id: Option<String>,
    title: String,
    markdown: String,
    state: State<'_, AppState>,
) -> AppResult<CanvasDocument> {
    let now = Utc::now().timestamp();
    let clean_title = if title.trim().is_empty() {
        "Channel Canvas".to_string()
    } else {
        title.trim().to_string()
    };

    let client = match build_client(&state, &workspace_id) {
        Ok(c) => c,
        Err(_) => {
            return Ok(CanvasDocument {
                id: canvas_id.unwrap_or_else(|| format!("local_canvas_{channel_id}_{now}")),
                channel_id: Some(channel_id),
                title: clean_title,
                markdown,
                updated_at: now,
                remote_synced: false,
            });
        }
    };

    let remote_id = match canvas_id.as_deref().filter(|id| !id.starts_with("local_")) {
        Some(existing_id) => {
            let changes = build_canvas_edit_changes(&markdown).to_string();
            match client
                .call(
                    "canvases.edit",
                    &[
                        ("canvas_id", existing_id.to_string()),
                        ("changes", changes),
                    ],
                )
                .await
            {
                Ok(_) => Some(existing_id.to_string()),
                Err(_) => None,
            }
        }
        None => {
            let content = build_canvas_create_content(&markdown).to_string();
            match client
                .call(
                    "conversations.canvases.create",
                    &[
                        ("channel_id", channel_id.clone()),
                        ("document_content", content),
                    ],
                )
                .await
            {
                Ok(resp) => resp
                    .get("canvas_id")
                    .and_then(Value::as_str)
                    .map(str::to_string),
                Err(_) => None,
            }
        }
    };

    let remote_synced = remote_id.is_some();
    Ok(CanvasDocument {
        id: remote_id
            .or(canvas_id)
            .unwrap_or_else(|| format!("local_canvas_{channel_id}_{now}")),
        channel_id: Some(channel_id),
        title: clean_title,
        markdown,
        updated_at: now,
        remote_synced,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_valid_slack_canvas_create_and_edit_payloads() {
        let create = build_canvas_create_content("# Notes\n- [ ] Ship v0.2");
        assert_eq!(create["type"], "markdown");
        assert_eq!(create["markdown"], "# Notes\n- [ ] Ship v0.2");

        let edit = build_canvas_edit_changes("# Updated");
        let arr = edit.as_array().expect("changes array");
        assert_eq!(arr[0]["operation"], "replace");
        assert_eq!(arr[0]["document_content"]["markdown"], "# Updated");
    }
}
