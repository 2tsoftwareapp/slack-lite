use std::collections::{HashMap, HashSet};

use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::CachedUser;
use crate::state::AppState;

const MAX_MEMBER_PAGES: usize = 3;

/// Deduplicates and validates user IDs into Slack's comma-separated `users` argument.
pub fn format_invite_user_ids(user_ids: &[String]) -> AppResult<String> {
    let mut seen = HashSet::new();
    let mut ordered = Vec::new();
    for raw in user_ids {
        let trimmed = raw.trim();
        if !trimmed.is_empty() && seen.insert(trimmed.to_string()) {
            ordered.push(trimmed.to_string());
        }
    }
    if ordered.is_empty() {
        return Err(AppError::Internal(
            "Select at least one user to invite.".into(),
        ));
    }
    Ok(ordered.join(","))
}

/// Resolves Slack member IDs against workspace users and sorts humans first, then A–Z.
pub fn resolve_and_sort_members(
    workspace_id: &str,
    member_ids: &[String],
    users: Vec<CachedUser>,
) -> Vec<CachedUser> {
    let by_id: HashMap<String, CachedUser> = users
        .into_iter()
        .map(|user| (user.id.clone(), user))
        .collect();

    let mut seen = HashSet::new();
    let mut resolved = Vec::with_capacity(member_ids.len());
    for raw_id in member_ids {
        let id = raw_id.trim();
        if id.is_empty() || !seen.insert(id.to_string()) {
            continue;
        }
        if let Some(user) = by_id.get(id) {
            resolved.push(user.clone());
        } else {
            resolved.push(CachedUser {
                workspace_id: workspace_id.to_string(),
                id: id.to_string(),
                username: None,
                display_name: None,
                real_name: None,
                avatar_url: None,
                is_bot: id == "USLACKBOT",
            });
        }
    }

    resolved.sort_by(|a, b| {
        a.is_bot
            .cmp(&b.is_bot)
            .then_with(|| {
                a.preferred_name()
                    .to_lowercase()
                    .cmp(&b.preferred_name().to_lowercase())
            })
            .then_with(|| a.id.cmp(&b.id))
    });
    resolved
}

#[tauri::command]
pub async fn list_channel_members(
    workspace_id: String,
    channel_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<CachedUser>> {
    let client = build_client(&state, &workspace_id)?;
    let mut member_ids = Vec::new();
    let mut cursor: Option<String> = None;

    for _ in 0..MAX_MEMBER_PAGES {
        let mut params = vec![
            ("channel", channel_id.clone()),
            ("limit", "200".to_string()),
        ];
        if let Some(ref c) = cursor {
            params.push(("cursor", c.clone()));
        }
        let resp = client.call("conversations.members", &params).await?;
        if let Some(arr) = resp.get("members").and_then(Value::as_array) {
            for item in arr {
                if let Some(id) = item.as_str() {
                    member_ids.push(id.to_string());
                }
            }
        }
        let next = resp
            .pointer("/response_metadata/next_cursor")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        if next.is_none() {
            break;
        }
        cursor = next;
    }

    let users = state
        .provider
        .list_workspace_users(&workspace_id)
        .await
        .unwrap_or_default();

    Ok(resolve_and_sort_members(&workspace_id, &member_ids, users))
}

#[tauri::command]
pub async fn invite_channel_members(
    workspace_id: String,
    channel_id: String,
    user_ids: Vec<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let users_csv = format_invite_user_ids(&user_ids)?;
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.invite",
            &[("channel", channel_id), ("users", users_csv)],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn kick_channel_member(
    workspace_id: String,
    channel_id: String,
    user_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let uid = user_id.trim();
    if uid.is_empty() {
        return Err(AppError::Internal("Missing user id to remove.".into()));
    }
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "conversations.kick",
            &[("channel", channel_id), ("user", uid.to_string())],
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fake_user(id: &str, name: &str, is_bot: bool) -> CachedUser {
        CachedUser {
            workspace_id: "T1".into(),
            id: id.into(),
            username: Some(name.to_lowercase()),
            display_name: Some(name.into()),
            real_name: Some(name.into()),
            avatar_url: None,
            is_bot,
        }
    }

    #[test]
    fn formats_and_deduplicates_invite_user_ids() {
        let ids = vec![" U2 ".into(), "U1".into(), "".into(), "U2".into()];
        assert_eq!(format_invite_user_ids(&ids).unwrap(), "U2,U1");
        assert!(format_invite_user_ids(&["   ".into()]).is_err());
    }

    #[test]
    fn resolves_and_sorts_humans_before_bots_alphabetically() {
        let users = vec![
            fake_user("U_BOT", "AlphaBot", true),
            fake_user("U2", "Zoe", false),
            fake_user("U1", "alice", false),
        ];
        let member_ids = vec![
            "U_BOT".into(),
            "U2".into(),
            "U1".into(),
            "U_UNKNOWN".into(),
            "U1".into(),
        ];
        let sorted = resolve_and_sort_members("T1", &member_ids, users);
        let ids: Vec<&str> = sorted.iter().map(|u| u.id.as_str()).collect();
        assert_eq!(ids, vec!["U1", "U_UNKNOWN", "U2", "U_BOT"]);
    }
}
