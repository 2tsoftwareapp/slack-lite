use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models_extras::{UserProfileDetails, UserProfileField};
use crate::state::AppState;

fn opt_str(val: Option<&Value>) -> Option<String> {
    val.and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

pub fn parse_user_profile(data: &Value) -> AppResult<UserProfileDetails> {
    let user = data
        .get("user")
        .ok_or_else(|| AppError::Internal("Slack users.info response missing user object.".into()))?;
    let id = opt_str(user.get("id")).unwrap_or_default();
    let profile = user.get("profile");

    let mut custom_fields = Vec::new();
    if let Some(fields_obj) = profile
        .and_then(|p| p.get("fields"))
        .and_then(Value::as_object)
    {
        for (key, field_val) in fields_obj {
            let value = opt_str(field_val.get("value"));
            if let Some(v) = value {
                let label = opt_str(field_val.get("label"))
                    .or_else(|| opt_str(field_val.get("alt")))
                    .unwrap_or_else(|| key.clone());
                custom_fields.push(UserProfileField { label, value: v });
            }
        }
    }

    Ok(UserProfileDetails {
        id,
        username: opt_str(user.get("name")),
        display_name: opt_str(profile.and_then(|p| p.get("display_name"))),
        real_name: opt_str(profile.and_then(|p| p.get("real_name")))
            .or_else(|| opt_str(user.get("real_name"))),
        title: opt_str(profile.and_then(|p| p.get("title"))),
        pronouns: opt_str(profile.and_then(|p| p.get("pronouns"))),
        status_text: opt_str(profile.and_then(|p| p.get("status_text"))),
        status_emoji: opt_str(profile.and_then(|p| p.get("status_emoji"))),
        email: opt_str(profile.and_then(|p| p.get("email"))),
        phone: opt_str(profile.and_then(|p| p.get("phone"))),
        tz: opt_str(user.get("tz")),
        tz_label: opt_str(user.get("tz_label")),
        tz_offset: user.get("tz_offset").and_then(Value::as_i64),
        avatar_url: opt_str(profile.and_then(|p| p.get("image_512")))
            .or_else(|| opt_str(profile.and_then(|p| p.get("image_192"))))
            .or_else(|| opt_str(profile.and_then(|p| p.get("image_72")))),
        is_bot: user.get("is_bot").and_then(Value::as_bool).unwrap_or(false),
        is_admin: user.get("is_admin").and_then(Value::as_bool).unwrap_or(false),
        custom_fields,
    })
}

#[tauri::command]
pub async fn get_user_profile(
    workspace_id: String,
    user_id: String,
    state: State<'_, AppState>,
) -> AppResult<UserProfileDetails> {
    let client = build_client(&state, &workspace_id)?;
    let data = client
        .call("users.info", &[("user", user_id), ("include_locale", "true".to_string())])
        .await?;
    parse_user_profile(&data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_user_profile_with_timezone_and_custom_fields() {
        let payload = json!({
            "ok": true,
            "user": {
                "id": "U_BOB",
                "name": "bob",
                "tz": "Asia/Tokyo",
                "tz_label": "Japan Standard Time",
                "tz_offset": 32400,
                "is_admin": true,
                "profile": {
                    "display_name": "Bob",
                    "real_name": "Bob Tanaka",
                    "title": "Staff Systems Engineer",
                    "pronouns": "he/him",
                    "status_emoji": ":rocket:",
                    "status_text": "Shipping SlackLite",
                    "email": "bob@acme.io",
                    "phone": "+81-90-0000-0000",
                    "image_192": "https://avatars.slack-edge.com/bob192.png",
                    "fields": {
                        "Xf01": { "label": "Team", "value": "Core Infrastructure" }
                    }
                }
            }
        });
        let p = parse_user_profile(&payload).unwrap();
        assert_eq!(p.id, "U_BOB");
        assert_eq!(p.title.as_deref(), Some("Staff Systems Engineer"));
        assert_eq!(p.tz_offset, Some(32400));
        assert_eq!(p.custom_fields.len(), 1);
        assert_eq!(p.custom_fields[0].label, "Team");
        assert_eq!(p.custom_fields[0].value, "Core Infrastructure");
    }
}
