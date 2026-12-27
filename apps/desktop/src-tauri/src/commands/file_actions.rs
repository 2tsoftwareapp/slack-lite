use std::collections::HashMap;

use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::CachedUser;
use crate::models_extras::{FileCommentItem, FileDetailsInfo};
use crate::state::AppState;

pub fn validate_file_title(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 200 {
        return Err(AppError::Internal(
            "File title must be between 1 and 200 characters.".into(),
        ));
    }
    Ok(trimmed.to_string())
}

pub fn parse_file_details(
    data: &Value,
    users: &HashMap<String, CachedUser>,
) -> AppResult<FileDetailsInfo> {
    let f = data.get("file").ok_or_else(|| {
        AppError::Internal("Slack files.info response missing file object.".into())
    })?;
    let id = f
        .get("id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let name = f
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or(&id)
        .to_string();
    let title = f
        .get("title")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(&name)
        .to_string();
    let user_id = f.get("user").and_then(Value::as_str).map(str::to_string);
    let user_name = user_id
        .as_deref()
        .and_then(|uid| users.get(uid))
        .map(CachedUser::preferred_name);

    let channels = f
        .get("channels")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default();

    let mut comments = Vec::new();
    if let Some(initial) = f.get("initial_comment").and_then(Value::as_object) {
        if let Some(c) = parse_comment_obj(initial, users) {
            comments.push(c);
        }
    }
    if let Some(arr) = data.get("comments").and_then(Value::as_array) {
        for item in arr {
            if let Some(obj) = item.as_object() {
                if let Some(c) = parse_comment_obj(obj, users) {
                    if !comments.iter().any(|existing| existing.id == c.id) {
                        comments.push(c);
                    }
                }
            }
        }
    }
    comments.sort_by_key(|c| c.timestamp);

    Ok(FileDetailsInfo {
        id,
        name,
        title,
        mimetype: f
            .get("mimetype")
            .and_then(Value::as_str)
            .map(str::to_string),
        filetype: f
            .get("filetype")
            .and_then(Value::as_str)
            .map(str::to_string),
        size: f.get("size").and_then(Value::as_i64),
        created: f.get("created").and_then(Value::as_i64).unwrap_or(0),
        user_id,
        user_name,
        permalink: f
            .get("permalink")
            .and_then(Value::as_str)
            .map(str::to_string),
        channels,
        comments,
    })
}

fn parse_comment_obj(
    obj: &serde_json::Map<String, Value>,
    users: &HashMap<String, CachedUser>,
) -> Option<FileCommentItem> {
    let id = obj.get("id").and_then(Value::as_str)?.to_string();
    let comment = obj
        .get("comment")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    if comment.is_empty() {
        return None;
    }
    let user_id = obj.get("user").and_then(Value::as_str).map(str::to_string);
    let user_name = user_id
        .as_deref()
        .and_then(|uid| users.get(uid))
        .map(CachedUser::preferred_name);
    let timestamp = obj.get("timestamp").and_then(Value::as_i64).unwrap_or(0);
    Some(FileCommentItem {
        id,
        user_id,
        user_name,
        comment,
        timestamp,
    })
}

#[tauri::command]
pub async fn get_file_details(
    workspace_id: String,
    file_id: String,
    state: State<'_, AppState>,
) -> AppResult<FileDetailsInfo> {
    let client = build_client(&state, &workspace_id)?;
    let data = client.call("files.info", &[("file", file_id)]).await?;
    let users = state
        .db
        .get_users_map(&workspace_id)
        .await
        .unwrap_or_default();
    parse_file_details(&data, &users)
}

#[tauri::command]
pub async fn share_file_to_channel(
    workspace_id: String,
    file_id: String,
    channel_id: String,
    comment: Option<String>,
    permalink: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    let share_res = client
        .call(
            "files.share",
            &[("file", file_id.clone()), ("channel", channel_id.clone())],
        )
        .await;

    let note = comment.unwrap_or_default().trim().to_string();
    if share_res.is_ok() {
        if !note.is_empty() {
            let _ = client
                .call(
                    "chat.postMessage",
                    &[("channel", channel_id), ("text", note)],
                )
                .await;
        }
        return Ok(());
    }

    // Fallback for newer Slack workspaces where `files.share` is restricted: post permalink.
    let link = permalink
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| share_res.unwrap_err())?;
    let text = if note.is_empty() {
        link
    } else {
        format!("{note}\n{link}")
    };
    client
        .call(
            "chat.postMessage",
            &[("channel", channel_id), ("text", text)],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn rename_file(
    workspace_id: String,
    file_id: String,
    title: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let clean = validate_file_title(&title)?;
    let client = build_client(&state, &workspace_id)?;
    client
        .call("files.edit", &[("file", file_id), ("title", clean.clone())])
        .await?;
    Ok(clean)
}

#[tauri::command]
pub async fn delete_file(
    workspace_id: String,
    file_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client.call("files.delete", &[("file", file_id)]).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_file_titles() {
        assert_eq!(validate_file_title("  Roadmap v2  ").unwrap(), "Roadmap v2");
        assert!(validate_file_title("   ").is_err());
    }

    #[test]
    fn parses_file_details_with_deduped_comments() {
        let payload = json!({
            "ok": true,
            "file": {
                "id": "F123",
                "name": "spec.pdf",
                "title": "Q4 Spec",
                "mimetype": "application/pdf",
                "filetype": "pdf",
                "size": 2048,
                "created": 1700000000,
                "user": "U1",
                "permalink": "https://acme.slack.com/files/U1/F123/spec.pdf",
                "channels": ["C1"],
                "initial_comment": { "id": "Fc1", "user": "U1", "comment": "Initial draft", "timestamp": 1700000001 }
            },
            "comments": [
                { "id": "Fc1", "user": "U1", "comment": "Initial draft", "timestamp": 1700000001 },
                { "id": "Fc2", "user": "U2", "comment": "Looks great!", "timestamp": 1700000050 }
            ]
        });
        let info = parse_file_details(&payload, &HashMap::new()).unwrap();
        assert_eq!(info.title, "Q4 Spec");
        assert_eq!(info.channels, vec!["C1"]);
        assert_eq!(info.comments.len(), 2);
        assert_eq!(info.comments[1].comment, "Looks great!");
    }
}
