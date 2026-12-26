use serde_json::Value;
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::models::{Conversation, ConversationType};
use crate::slack::client::SlackApiClient;
use crate::state::AppState;

pub(super) fn build_client(
    state: &State<'_, AppState>,
    workspace_id: &str,
) -> AppResult<SlackApiClient> {
    let creds = state
        .cred_store
        .load()?
        .ok_or_else(|| AppError::SessionExpired("missing_credentials".into()))?;
    let token = creds
        .token_for(workspace_id)
        .ok_or_else(|| AppError::SessionExpired("missing_workspace_token".into()))?
        .to_string();
    let cookie = creds.cookie_header_for(workspace_id);
    SlackApiClient::new(token, cookie, creds.user_agent.clone())
}

/// Normalizes a user-typed channel name into a valid Slack slug (lowercase, `-`, ≤ 80 chars).
pub fn normalize_channel_name(raw: &str) -> AppResult<String> {
    let mut slug = String::new();
    let mut prev_dash = false;
    for ch in raw.trim().to_lowercase().chars() {
        if ch.is_alphanumeric() || ch == '_' {
            slug.push(ch);
            prev_dash = false;
        } else if (ch == '-' || ch.is_whitespace()) && !slug.is_empty() && !prev_dash {
            slug.push('-');
            prev_dash = true;
        }
    }
    let cleaned = slug.trim_matches('-').chars().take(80).collect::<String>();
    if cleaned.is_empty() {
        return Err(AppError::Internal(
            "Channel name must contain at least one letter or number.".into(),
        ));
    }
    Ok(cleaned)
}

fn parse_channel_value(workspace_id: &str, ch: &Value) -> AppResult<Conversation> {
    let id = ch
        .get("id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::Internal("Slack response missing channel id".into()))?
        .to_string();
    let name = ch
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or(&id)
        .to_string();
    let is_private = ch
        .get("is_private")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let is_archived = ch
        .get("is_archived")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let topic = ch
        .pointer("/topic/value")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let purpose = ch
        .pointer("/purpose/value")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let num_members = ch.get("num_members").and_then(Value::as_i64);

    Ok(Conversation {
        id,
        workspace_id: workspace_id.to_string(),
        name,
        conversation_type: if is_private {
            ConversationType::PrivateChannel
        } else {
            ConversationType::PublicChannel
        },
        topic,
        purpose,
        is_archived,
        is_member: true,
        num_members,
        dm_user_id: None,
        avatar_url: None,
        is_bot: false,
        last_message_ts: None,
        sort_order: None,
        has_unreads: false,
        mention_count: 0,
        section_name: None,
        is_ext_shared: ch
            .get("is_ext_shared")
            .and_then(Value::as_bool)
            .unwrap_or(false),
    })
}

#[tauri::command]
pub async fn create_channel(
    workspace_id: String,
    name: String,
    is_private: bool,
    description: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<Conversation> {
    let slug = normalize_channel_name(&name)?;
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "conversations.create",
            &[
                ("name", slug),
                (
                    "is_private",
                    if is_private { "true" } else { "false" }.into(),
                ),
            ],
        )
        .await?;
    let mut conv = parse_channel_value(&workspace_id, resp.get("channel").unwrap_or(&Value::Null))?;

    if let Some(desc) = description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        if client
            .call(
                "conversations.setPurpose",
                &[("channel", conv.id.clone()), ("purpose", desc.to_string())],
            )
            .await
            .is_ok()
        {
            conv.purpose = Some(desc.to_string());
        }
    }

    let _ = state
        .db
        .upsert_conversations(std::slice::from_ref(&conv))
        .await;
    Ok(conv)
}

#[tauri::command]
pub async fn rename_channel(
    workspace_id: String,
    channel_id: String,
    new_name: String,
    state: State<'_, AppState>,
) -> AppResult<Conversation> {
    let slug = normalize_channel_name(&new_name)?;
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "conversations.rename",
            &[("channel", channel_id), ("name", slug)],
        )
        .await?;
    let conv = parse_channel_value(&workspace_id, resp.get("channel").unwrap_or(&Value::Null))?;
    let _ = state
        .db
        .upsert_conversations(std::slice::from_ref(&conv))
        .await;
    Ok(conv)
}

#[tauri::command]
pub async fn convert_channel_to_private(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.convertToPrivate",
            &[("channel", channel_id.clone())],
        )
        .await?;
    let _ = state
        .db
        .set_conversation_type(&workspace_id, &channel_id, "private_channel")
        .await;
    Ok(())
}

#[tauri::command]
pub async fn convert_channel_to_public(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "admin.conversations.convertToPublic",
            &[("channel_id", channel_id.clone())],
        )
        .await?;
    let _ = state
        .db
        .set_conversation_type(&workspace_id, &channel_id, "public_channel")
        .await;
    Ok(())
}

#[tauri::command]
pub async fn archive_channel(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call("conversations.archive", &[("channel", channel_id.clone())])
        .await?;
    let _ = state
        .db
        .set_conversation_archived(&workspace_id, &channel_id, true)
        .await;
    Ok(())
}

#[tauri::command]
pub async fn unarchive_channel(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.unarchive",
            &[("channel", channel_id.clone())],
        )
        .await?;
    let _ = state
        .db
        .set_conversation_archived(&workspace_id, &channel_id, false)
        .await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_channel_names_into_valid_slack_slugs() {
        assert_eq!(
            normalize_channel_name("  Release PaaS v2! ").unwrap(),
            "release-paas-v2"
        );
        assert_eq!(
            normalize_channel_name("dev_ops---team").unwrap(),
            "dev_ops-team"
        );
        assert!(normalize_channel_name("   !!!  ").is_err());
    }
}
