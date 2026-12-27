use chrono::Utc;
use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models::CanvasDocument;
use crate::state::AppState;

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

#[tauri::command]
pub async fn get_channel_canvas(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Option<CanvasDocument>> {
    let client = build_client(&state, &workspace_id)?;
    let info = match client
        .call("conversations.info", &[("channel", channel_id.clone())])
        .await
    {
        Ok(v) => v,
        Err(_) => return Ok(None),
    };

    let canvas_id = info
        .pointer("/channel/properties/canvas/file_id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty());

    let Some(file_id) = canvas_id else {
        return Ok(None);
    };

    let file_resp = match client
        .call("files.info", &[("file", file_id.to_string())])
        .await
    {
        Ok(v) => v,
        Err(_) => return Ok(None),
    };

    let title = file_resp
        .pointer("/file/title")
        .and_then(Value::as_str)
        .unwrap_or("Channel Canvas")
        .to_string();
    let markdown = file_resp
        .get("content")
        .and_then(Value::as_str)
        .or_else(|| file_resp.pointer("/file/preview").and_then(Value::as_str))
        .unwrap_or("")
        .to_string();
    let updated_at = file_resp
        .pointer("/file/updated")
        .and_then(Value::as_i64)
        .unwrap_or_else(|| Utc::now().timestamp());

    Ok(Some(CanvasDocument {
        id: file_id.to_string(),
        channel_id: Some(channel_id),
        title,
        markdown,
        updated_at,
        remote_synced: true,
    }))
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
                id: canvas_id.unwrap_or_else(|| format!("local_canvas_{channel_id}")),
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
            .unwrap_or_else(|| format!("local_canvas_{channel_id}")),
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
