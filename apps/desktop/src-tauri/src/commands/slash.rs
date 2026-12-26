use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::state::AppState;

/// Normalizes a slash command name to ensure a leading `/` and no whitespace.
pub fn normalize_slash_command(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.chars().any(char::is_whitespace) {
        return Err(AppError::Internal("Invalid slash command.".into()));
    }
    Ok(if trimmed.starts_with('/') {
        trimmed.to_string()
    } else {
        format!("/{trimmed}")
    })
}

#[tauri::command]
pub async fn set_user_status(
    workspace_id: String,
    status_text: String,
    status_emoji: String,
    status_expiration: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    let profile = json!({
        "status_text": status_text.trim(),
        "status_emoji": status_emoji.trim(),
        "status_expiration": status_expiration.unwrap_or(0),
    })
    .to_string();
    client
        .call("users.profile.set", &[("profile", profile)])
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn set_user_dnd(
    workspace_id: String,
    num_minutes: i64,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    if num_minutes <= 0 {
        client.call("dnd.endSnooze", &[]).await?;
    } else {
        client
            .call("dnd.setSnooze", &[("num_minutes", num_minutes.to_string())])
            .await?;
    }
    Ok(())
}

#[tauri::command]
pub async fn add_reminder(
    workspace_id: String,
    text: String,
    time: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let clean_text = text.trim();
    let clean_time = time.trim();
    if clean_text.is_empty() || clean_time.is_empty() {
        return Err(AppError::Internal(
            "Reminder text and time are required (e.g. /remind Check deploy in 20m).".into(),
        ));
    }
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "reminders.add",
            &[
                ("text", clean_text.to_string()),
                ("time", clean_time.to_string()),
            ],
        )
        .await?;
    Ok(resp
        .pointer("/reminder/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string())
}

#[tauri::command]
pub async fn execute_slash_command(
    workspace_id: String,
    channel_id: String,
    command: String,
    text: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cmd = normalize_slash_command(&command)?;
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "chat.command",
            &[
                ("channel", channel_id),
                ("command", cmd),
                ("text", text.trim().to_string()),
            ],
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_slash_commands() {
        assert_eq!(normalize_slash_command("/giphy").unwrap(), "/giphy");
        assert_eq!(normalize_slash_command("jira").unwrap(), "/jira");
        assert!(normalize_slash_command("   ").is_err());
        assert!(normalize_slash_command("/bad cmd").is_err());
    }
}
