use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::state::AppState;

/// Builds the Slack `blocks.actions` action payload object for a given interactive element type.
pub fn build_action_payload(
    element_type: &str,
    block_id: &str,
    action_id: &str,
    value: Option<&str>,
    values: &[String],
) -> Value {
    let mut obj = json!({
        "type": element_type,
        "block_id": block_id,
        "action_id": action_id,
    });
    let map = obj.as_object_mut().expect("json object");
    match element_type {
        "button" => {
            if let Some(v) = value {
                map.insert("value".into(), json!(v));
            }
        }
        "static_select" | "overflow" => {
            if let Some(v) = value {
                map.insert("selected_option".into(), json!({ "value": v }));
            }
        }
        "datepicker" => {
            if let Some(v) = value {
                map.insert("selected_date".into(), json!(v));
            }
        }
        "timepicker" => {
            if let Some(v) = value {
                map.insert("selected_time".into(), json!(v));
            }
        }
        "checkboxes" => {
            let selected: Vec<Value> = values.iter().map(|v| json!({ "value": v })).collect();
            map.insert("selected_options".into(), Value::Array(selected));
        }
        _ => {}
    }
    obj
}

#[tauri::command]
pub async fn invoke_block_action(
    workspace_id: String,
    channel_id: String,
    message_ts: String,
    block_id: String,
    action_id: String,
    element_type: String,
    value: Option<String>,
    values: Option<Vec<String>>,
    state: State<'_, AppState>,
) -> AppResult<Option<crate::models::AppViewSurface>> {
    if channel_id.trim().is_empty() || message_ts.trim().is_empty() || action_id.trim().is_empty() {
        return Err(AppError::Internal(
            "Missing Block Kit action identifiers.".into(),
        ));
    }
    let client = build_client(&state, &workspace_id)?;
    let action_obj = build_action_payload(
        element_type.trim(),
        block_id.trim(),
        action_id.trim(),
        value.as_deref(),
        values.as_deref().unwrap_or(&[]),
    );
    let container = json!({
        "type": "message",
        "message_ts": message_ts,
        "channel_id": channel_id,
    });
    let actions = Value::Array(vec![action_obj]);

    let resp = client
        .call(
            "blocks.actions",
            &[
                ("actions", actions.to_string()),
                ("container", container.to_string()),
                ("service_id", String::new()),
            ],
        )
        .await?;
    Ok(resp
        .get("view")
        .and_then(crate::commands::app_views::parse_app_view_surface))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_slack_compatible_action_payloads() {
        let btn = build_action_payload("button", "b1", "a1", Some("ok"), &[]);
        assert_eq!(btn["value"], "ok");

        let sel = build_action_payload("static_select", "b1", "a2", Some("prod"), &[]);
        assert_eq!(sel["selected_option"]["value"], "prod");

        let dp = build_action_payload("datepicker", "b1", "a3", Some("2026-12-27"), &[]);
        assert_eq!(dp["selected_date"], "2026-12-27");

        let cb = build_action_payload(
            "checkboxes",
            "b1",
            "a4",
            None,
            &["opt1".into(), "opt2".into()],
        );
        assert_eq!(cb["selected_options"].as_array().unwrap().len(), 2);
    }
}
