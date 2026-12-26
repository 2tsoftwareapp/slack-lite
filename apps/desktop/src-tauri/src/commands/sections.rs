use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models_extras::SidebarSectionInfo;
use crate::state::AppState;

pub fn validate_section_name(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::Internal("Section name is required.".into()));
    }
    if trimmed.chars().count() > 80 {
        return Err(AppError::Internal(
            "Section name must be 80 characters or fewer.".into(),
        ));
    }
    Ok(trimmed.to_string())
}

pub fn parse_sidebar_sections(data: &Value) -> Vec<SidebarSectionInfo> {
    let Some(arr) = data.get("channel_sections").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for item in arr {
        let section_type = item
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("standard")
            .to_string();
        if section_type != "standard" {
            continue;
        }
        let Some(id) = item
            .get("channel_section_id")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let name = item
            .get("name")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("Section")
            .to_string();
        let channel_ids = item
            .pointer("/channel_ids_page/channel_ids")
            .and_then(Value::as_array)
            .map(|ids| {
                ids.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default();
        out.push(SidebarSectionInfo {
            id: id.to_string(),
            name,
            section_type,
            channel_ids,
        });
    }
    out
}

#[tauri::command]
pub async fn list_sidebar_sections(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<SidebarSectionInfo>> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client.call("users.channelSections.list", &[]).await?;
    Ok(parse_sidebar_sections(&resp))
}

#[tauri::command]
pub async fn create_sidebar_section(
    workspace_id: String,
    name: String,
    state: State<'_, AppState>,
) -> AppResult<SidebarSectionInfo> {
    let clean = validate_section_name(&name)?;
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call("users.channelSections.create", &[("name", clean.clone())])
        .await?;
    let id = resp
        .get("channel_section_id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::Internal("Slack response missing channel_section_id".into()))?
        .to_string();
    Ok(SidebarSectionInfo {
        id,
        name: clean,
        section_type: "standard".to_string(),
        channel_ids: Vec::new(),
    })
}

#[tauri::command]
pub async fn rename_sidebar_section(
    workspace_id: String,
    section_id: String,
    old_name: String,
    new_name: String,
    state: State<'_, AppState>,
) -> AppResult<SidebarSectionInfo> {
    let clean = validate_section_name(&new_name)?;
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "users.channelSections.update",
            &[
                ("channel_section_id", section_id.clone()),
                ("name", clean.clone()),
            ],
        )
        .await?;
    let _ = state
        .db
        .rename_conversation_section(&workspace_id, &old_name, &clean)
        .await;
    Ok(SidebarSectionInfo {
        id: section_id,
        name: clean,
        section_type: "standard".to_string(),
        channel_ids: Vec::new(),
    })
}

#[tauri::command]
pub async fn delete_sidebar_section(
    workspace_id: String,
    section_id: String,
    section_name: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "users.channelSections.delete",
            &[("channel_section_id", section_id)],
        )
        .await?;
    let _ = state
        .db
        .clear_conversation_section(&workspace_id, &section_name)
        .await;
    Ok(())
}

#[tauri::command]
pub async fn move_channel_to_section(
    workspace_id: String,
    channel_id: String,
    target_section_id: Option<String>,
    target_section_name: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let client = build_client(&state, &workspace_id)?;
    if let Some(sec_id) = target_section_id.as_deref().filter(|s| !s.is_empty()) {
        let payload = json!([{
            "channel_section_id": sec_id,
            "channel_ids": [channel_id],
        }])
        .to_string();
        client
            .call(
                "users.channelSections.channels.bulkUpdate",
                &[("insert", payload)],
            )
            .await?;
    } else if let Ok(sections) = client.call("users.channelSections.list", &[]).await {
        let removes: Vec<Value> = sections
            .get("channel_sections")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(|sec| {
                let sec_type = sec.get("type").and_then(Value::as_str)?;
                if sec_type != "standard" && sec_type != "stars" {
                    return None;
                }
                let sec_id = sec.get("channel_section_id").and_then(Value::as_str)?;
                let has_channel = sec
                    .pointer("/channel_ids_page/channel_ids")
                    .and_then(Value::as_array)
                    .map(|ids| ids.iter().any(|v| v.as_str() == Some(&channel_id)))
                    .unwrap_or(false);
                has_channel.then(|| {
                    json!({
                        "channel_section_id": sec_id,
                        "channel_ids": [channel_id],
                    })
                })
            })
            .collect();
        if !removes.is_empty() {
            client
                .call(
                    "users.channelSections.channels.bulkUpdate",
                    &[("remove", Value::Array(removes).to_string())],
                )
                .await?;
        }
    }

    let _ = state
        .db
        .set_conversation_section(&workspace_id, &channel_id, target_section_name.as_deref())
        .await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_section_names() {
        assert_eq!(validate_section_name("  Core Team ").unwrap(), "Core Team");
        assert!(validate_section_name("   ").is_err());
    }

    #[test]
    fn parses_only_standard_custom_sections() {
        let payload = json!({
            "channel_sections": [
                { "channel_section_id": "S_STAR", "type": "stars", "name": "Starred" },
                {
                    "channel_section_id": "S_1",
                    "type": "standard",
                    "name": "Projects",
                    "channel_ids_page": { "channel_ids": ["C1", "C2"] }
                }
            ]
        });
        let list = parse_sidebar_sections(&payload);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "S_1");
        assert_eq!(list[0].name, "Projects");
        assert_eq!(list[0].channel_ids, vec!["C1", "C2"]);
    }
}
