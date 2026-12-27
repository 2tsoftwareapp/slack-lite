use std::collections::HashMap;

use serde_json::Value;
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models_extras::CustomEmojiEntry;
use crate::slack::multipart::MultipartFile;
use crate::state::AppState;

const MAX_EMOJI_BYTES: usize = 512 * 1024;

pub fn validate_emoji_name(raw: &str) -> AppResult<String> {
    let cleaned = raw.trim().trim_matches(':').to_ascii_lowercase();
    if cleaned.is_empty() || cleaned.len() > 100 {
        return Err(AppError::Internal(
            "Emoji name must be between 1 and 100 characters.".into(),
        ));
    }
    if !cleaned
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_' || b == b'-')
    {
        return Err(AppError::Internal(
            "Emoji name may only contain lowercase letters, numbers, dashes, and underscores."
                .into(),
        ));
    }
    Ok(cleaned)
}

pub fn parse_custom_emoji_entries(data: &Value) -> Vec<CustomEmojiEntry> {
    let Some(obj) = data.get("emoji").and_then(Value::as_object) else {
        return Vec::new();
    };
    let mut raw: HashMap<String, String> = HashMap::with_capacity(obj.len());
    for (k, v) in obj {
        if let Some(val) = v.as_str() {
            raw.insert(k.clone(), val.to_string());
        }
    }

    let mut entries: Vec<CustomEmojiEntry> = Vec::with_capacity(raw.len());
    for (name, val) in &raw {
        let alias_for = val.strip_prefix("alias:").map(str::to_string);
        let mut current = val.as_str();
        let mut hops = 0;
        while let Some(target) = current.strip_prefix("alias:") {
            if hops >= 5 {
                break;
            }
            if let Some(next) = raw.get(target) {
                current = next.as_str();
                hops += 1;
            } else {
                break;
            }
        }
        let url = if current.starts_with("http://") || current.starts_with("https://") {
            current.to_string()
        } else {
            String::new()
        };
        entries.push(CustomEmojiEntry {
            name: name.clone(),
            url,
            alias_for,
        });
    }
    entries.sort_by(|a, b| a.name.cmp(&b.name));
    entries
}

#[tauri::command]
pub async fn list_custom_emoji_entries(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<CustomEmojiEntry>> {
    let client = build_client(&state, &workspace_id)?;
    let data = client.call("emoji.list", &[]).await?;
    Ok(parse_custom_emoji_entries(&data))
}

#[tauri::command]
pub async fn add_custom_emoji(
    workspace_id: String,
    name: String,
    file_name: String,
    mime_type: String,
    bytes: Vec<u8>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let emoji_name = validate_emoji_name(&name)?;
    if bytes.is_empty() {
        return Err(AppError::Internal("Emoji image file is empty.".into()));
    }
    if bytes.len() > MAX_EMOJI_BYTES {
        return Err(AppError::Internal(
            "Emoji image must be smaller than 512 KB.".into(),
        ));
    }
    let safe_mime = match mime_type.as_str() {
        "image/png" | "image/jpeg" | "image/gif" | "image/webp" => mime_type.as_str(),
        _ => "image/png",
    };
    let client = build_client(&state, &workspace_id)?;
    let file = MultipartFile {
        field_name: "image",
        file_name: if file_name.trim().is_empty() {
            "emoji.png"
        } else {
            file_name.trim()
        },
        mime_type: safe_mime,
        bytes: &bytes,
    };
    client
        .call_multipart(
            "emoji.add",
            &[("mode", "data"), ("name", &emoji_name)],
            Some(&file),
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn add_custom_emoji_alias(
    workspace_id: String,
    name: String,
    alias_for: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let emoji_name = validate_emoji_name(&name)?;
    let target_name = validate_emoji_name(&alias_for)?;
    if emoji_name == target_name {
        return Err(AppError::Internal(
            "Alias name must be different from target emoji.".into(),
        ));
    }
    let client = build_client(&state, &workspace_id)?;
    client
        .call(
            "emoji.add",
            &[
                ("mode", "alias".to_string()),
                ("name", emoji_name),
                ("alias_for", target_name),
            ],
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn remove_custom_emoji(
    workspace_id: String,
    name: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let emoji_name = validate_emoji_name(&name)?;
    let client = build_client(&state, &workspace_id)?;
    client.call("emoji.remove", &[("name", emoji_name)]).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_and_normalizes_emoji_names() {
        assert_eq!(
            validate_emoji_name(":Party_Parrot-1:").unwrap(),
            "party_parrot-1"
        );
        assert!(validate_emoji_name("").is_err());
        assert!(validate_emoji_name("bad name!").is_err());
    }

    #[test]
    fn parses_custom_emojis_and_resolves_aliases() {
        let payload = json!({
            "ok": true,
            "emoji": {
                "shipit": "https://emoji.slack-edge.com/shipit.png",
                "launch": "alias:shipit",
                "tada_alias": "alias:tada"
            }
        });
        let entries = parse_custom_emoji_entries(&payload);
        assert_eq!(entries.len(), 3);
        let launch = entries.iter().find(|e| e.name == "launch").unwrap();
        assert_eq!(launch.alias_for.as_deref(), Some("shipit"));
        assert_eq!(launch.url, "https://emoji.slack-edge.com/shipit.png");
        let tada = entries.iter().find(|e| e.name == "tada_alias").unwrap();
        assert_eq!(tada.alias_for.as_deref(), Some("tada"));
        assert_eq!(tada.url, "");
    }
}
