use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models_extras::SlackConnectInvite;
use crate::state::AppState;

pub fn validate_invite_email(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim().to_ascii_lowercase();
    let Some((local, domain)) = trimmed.split_once('@') else {
        return Err(AppError::Internal("Enter a valid email address.".into()));
    };
    if local.is_empty() || !domain.contains('.') || domain.starts_with('.') || domain.ends_with('.')
    {
        return Err(AppError::Internal("Enter a valid email address.".into()));
    }
    Ok(trimmed)
}

pub fn parse_connect_invites(data: &Value) -> Vec<SlackConnectInvite> {
    let Some(arr) = data.get("invites").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for item in arr {
        let Some(id) = item
            .pointer("/invite/id")
            .and_then(Value::as_str)
            .or_else(|| item.get("id").and_then(Value::as_str))
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let direction = item
            .get("direction")
            .and_then(Value::as_str)
            .unwrap_or("incoming")
            .to_string();
        let status = item
            .get("status")
            .and_then(Value::as_str)
            .unwrap_or("pending")
            .to_string();
        let channel_id = item
            .pointer("/channel/id")
            .and_then(Value::as_str)
            .map(str::to_string);
        let channel_name = item
            .pointer("/channel/name")
            .and_then(Value::as_str)
            .unwrap_or("external-channel")
            .to_string();
        let inviting_team_name = item
            .pointer("/invite/inviting_team/name")
            .and_then(Value::as_str)
            .map(str::to_string);
        let inviting_user_name = item
            .pointer("/invite/inviting_user/profile/display_name")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .or_else(|| {
                item.pointer("/invite/inviting_user/name")
                    .and_then(Value::as_str)
            })
            .map(str::to_string);
        let recipient_email = item
            .pointer("/invite/recipient_email")
            .and_then(Value::as_str)
            .map(str::to_string);
        let date_created = item.pointer("/invite/date_created").and_then(Value::as_i64);
        out.push(SlackConnectInvite {
            id: id.to_string(),
            channel_id,
            channel_name,
            direction,
            status,
            inviting_team_name,
            inviting_user_name,
            recipient_email,
            date_created,
        });
    }
    out
}

#[tauri::command]
pub async fn list_connect_invites(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<SlackConnectInvite>> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client.call("conversations.listConnectInvites", &[]).await?;
    Ok(parse_connect_invites(&resp))
}

#[tauri::command]
pub async fn invite_external_to_channel(
    workspace_id: String,
    channel_id: String,
    email: String,
    external_limited: bool,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let clean_email = validate_invite_email(&email)?;
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "conversations.inviteShared",
            &[
                ("channel", channel_id),
                ("emails", clean_email),
                (
                    "external_limited",
                    if external_limited { "true" } else { "false" }.into(),
                ),
            ],
        )
        .await?;
    Ok(resp
        .get("invite_id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string())
}

#[tauri::command]
pub async fn accept_connect_invite(
    workspace_id: String,
    invite_id: String,
    channel_name: String,
    is_private: bool,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.acceptSharedInvite",
            &[
                ("invite_id", invite_id),
                ("channel_name", channel_name),
                (
                    "is_private",
                    if is_private { "true" } else { "false" }.into(),
                ),
            ],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn decline_connect_invite(
    workspace_id: String,
    invite_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.declineSharedInvite",
            &[("invite_id", invite_id)],
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_external_invite_emails() {
        assert_eq!(
            validate_invite_email("  Partner@Acme.IO ").unwrap(),
            "partner@acme.io"
        );
        assert!(validate_invite_email("not-an-email").is_err());
        assert!(validate_invite_email("user@localhost").is_err());
    }

    #[test]
    fn parses_slack_connect_invites() {
        let payload = json!({
            "invites": [{
                "direction": "incoming",
                "status": "pending",
                "channel": { "id": "C_EXT", "name": "partner-acme" },
                "invite": {
                    "id": "I_123",
                    "inviting_team": { "name": "Acme Partner" },
                    "inviting_user": { "name": "jane" },
                    "recipient_email": "me@corp.com",
                    "date_created": 1700000000
                }
            }]
        });
        let list = parse_connect_invites(&payload);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "I_123");
        assert_eq!(list[0].channel_name, "partner-acme");
        assert_eq!(list[0].inviting_team_name.as_deref(), Some("Acme Partner"));
    }
}
