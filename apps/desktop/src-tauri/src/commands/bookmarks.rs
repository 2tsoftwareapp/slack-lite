use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::ChannelBookmark;
use crate::state::AppState;

/// Validates and normalizes a bookmark URL, allowing only `http://` and `https://`.
pub fn validate_bookmark_link(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::Internal("Bookmark URL is required.".into()));
    }
    let before_slash = trimmed.split('/').next().unwrap_or("");
    let has_non_port_colon = before_slash
        .split_once(':')
        .map(|(_, after)| {
            !after.is_empty()
                && !after.starts_with("//")
                && !after.chars().all(|c| c.is_ascii_digit())
        })
        .unwrap_or(false);
    if has_non_port_colon {
        return Err(AppError::Internal(
            "Bookmark URL must start with http:// or https://.".into(),
        ));
    }
    let normalized = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("https://{trimmed}")
    };
    let lower = normalized.to_ascii_lowercase();
    if !lower.starts_with("http://") && !lower.starts_with("https://") {
        return Err(AppError::Internal(
            "Bookmark URL must start with http:// or https://.".into(),
        ));
    }
    let after_scheme = normalized
        .split_once("://")
        .map(|(_, rest)| rest)
        .unwrap_or("");
    if after_scheme.is_empty() || after_scheme.starts_with('/') {
        return Err(AppError::Internal(
            "Bookmark URL must include a valid host.".into(),
        ));
    }
    Ok(normalized)
}

pub fn parse_bookmark(channel_id: &str, item: &Value) -> AppResult<ChannelBookmark> {
    let id = item
        .get("id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::Internal("Slack response missing bookmark id".into()))?
        .to_string();
    let title = item
        .get("title")
        .and_then(Value::as_str)
        .unwrap_or("Bookmark")
        .to_string();
    let link = item
        .get("link")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    Ok(ChannelBookmark {
        id,
        channel_id: channel_id.to_string(),
        title,
        link,
        emoji: item
            .get("emoji")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .map(str::to_string),
        icon_url: item
            .get("icon_url")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .map(str::to_string),
        bookmark_type: item
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("link")
            .to_string(),
    })
}

#[tauri::command]
pub async fn add_bookmark(
    workspace_id: String,
    channel_id: String,
    title: String,
    link: String,
    emoji: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<ChannelBookmark> {
    let clean_title = title.trim();
    if clean_title.is_empty() {
        return Err(AppError::Internal("Bookmark title is required.".into()));
    }
    let clean_link = validate_bookmark_link(&link)?;
    let client = build_client(&state, &workspace_id)?;

    let mut params = vec![
        ("channel_id", channel_id.clone()),
        ("title", clean_title.to_string()),
        ("type", "link".to_string()),
        ("link", clean_link),
    ];
    if let Some(em) = emoji.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        params.push(("emoji", em.to_string()));
    }

    let resp = client.call("bookmarks.add", &params).await?;
    parse_bookmark(&channel_id, resp.get("bookmark").unwrap_or(&Value::Null))
}

#[tauri::command]
pub async fn edit_bookmark(
    workspace_id: String,
    channel_id: String,
    bookmark_id: String,
    title: String,
    link: String,
    emoji: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<ChannelBookmark> {
    let clean_title = title.trim();
    if clean_title.is_empty() {
        return Err(AppError::Internal("Bookmark title is required.".into()));
    }
    let clean_link = validate_bookmark_link(&link)?;
    let client = build_client(&state, &workspace_id)?;

    let mut params = vec![
        ("bookmark_id", bookmark_id),
        ("channel_id", channel_id.clone()),
        ("title", clean_title.to_string()),
        ("link", clean_link),
    ];
    if let Some(em) = emoji.as_deref().map(str::trim) {
        params.push(("emoji", em.to_string()));
    }

    let resp = client.call("bookmarks.edit", &params).await?;
    parse_bookmark(&channel_id, resp.get("bookmark").unwrap_or(&Value::Null))
}

#[tauri::command]
pub async fn remove_bookmark(
    workspace_id: String,
    channel_id: String,
    bookmark_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let id = bookmark_id.trim();
    if id.is_empty() {
        return Err(AppError::Internal("Bookmark id is required.".into()));
    }
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "bookmarks.remove",
            &[("bookmark_id", id.to_string()), ("channel_id", channel_id)],
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_and_normalizes_bookmark_links() {
        assert_eq!(
            validate_bookmark_link("docs.slack.dev/api").unwrap(),
            "https://docs.slack.dev/api"
        );
        assert_eq!(
            validate_bookmark_link("  https://example.com/a ").unwrap(),
            "https://example.com/a"
        );
        assert!(validate_bookmark_link("javascript:alert(1)").is_err());
        assert!(validate_bookmark_link("   ").is_err());
    }

    #[test]
    fn parses_slack_bookmark_payload() {
        let payload = json!({
            "id": "Bk123",
            "title": "Runbook",
            "link": "https://example.com/runbook",
            "emoji": ":book:",
            "type": "link"
        });
        let bm = parse_bookmark("C1", &payload).unwrap();
        assert_eq!(bm.id, "Bk123");
        assert_eq!(bm.channel_id, "C1");
        assert_eq!(bm.title, "Runbook");
        assert_eq!(bm.emoji.as_deref(), Some(":book:"));
    }
}
