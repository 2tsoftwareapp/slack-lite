use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::AppResult;
use crate::models_extras::UserGroup;
use crate::state::AppState;

pub fn parse_user_groups(data: &Value) -> Vec<UserGroup> {
    let Some(arr) = data.get("usergroups").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut groups = Vec::new();
    for item in arr {
        let deleted_at = item.get("date_delete").and_then(Value::as_i64).unwrap_or(0);
        if deleted_at > 0 {
            continue;
        }
        let Some(id) = item
            .get("id")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let handle = item
            .get("handle")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(id)
            .to_string();
        let name = item
            .get("name")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&handle)
            .to_string();
        let description = item
            .get("description")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let user_ids: Vec<String> = item
            .get("users")
            .and_then(Value::as_array)
            .map(|ids| {
                ids.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default();
        let user_count = item
            .get("user_count")
            .and_then(Value::as_i64)
            .unwrap_or(user_ids.len() as i64);

        groups.push(UserGroup {
            id: id.to_string(),
            name,
            handle,
            description,
            user_count,
            user_ids,
        });
    }
    groups.sort_by_key(|a| a.handle.to_lowercase());
    groups
}

#[tauri::command]
pub async fn list_user_groups(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<UserGroup>> {
    let client = build_client(&state, &workspace_id)?;
    let resp = client
        .call(
            "usergroups.list",
            &[
                ("include_users", "true".to_string()),
                ("include_count", "true".to_string()),
            ],
        )
        .await?;
    Ok(parse_user_groups(&resp))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_active_user_groups_and_skips_deleted() {
        let payload = json!({
            "usergroups": [
                {
                    "id": "S_OLD",
                    "name": "Archived",
                    "handle": "old",
                    "date_delete": 1700000000,
                    "users": ["U1"]
                },
                {
                    "id": "S_ENG",
                    "name": "Engineering",
                    "handle": "eng-team",
                    "description": "Core engineers",
                    "date_delete": 0,
                    "user_count": 2,
                    "users": ["U1", "U2"]
                }
            ]
        });
        let groups = parse_user_groups(&payload);
        assert_eq!(groups.len(), 1);
        assert_eq!(groups[0].id, "S_ENG");
        assert_eq!(groups[0].handle, "eng-team");
        assert_eq!(groups[0].user_ids, vec!["U1", "U2"]);
    }
}
