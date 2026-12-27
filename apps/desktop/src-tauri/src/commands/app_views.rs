use std::collections::HashMap;

use serde_json::{json, Value};
use tauri::State;

use crate::commands::channel_admin::build_client;
use crate::error::{AppError, AppResult};
use crate::models::{AppViewBlock, AppViewSurface, BlockActionElement, BlockActionOption};
use crate::slack::block_actions::extract_block_actions;
use crate::state::AppState;

fn text_of(val: Option<&Value>) -> Option<String> {
    val.and_then(|v| v.get("text").and_then(Value::as_str).or_else(|| v.as_str()))
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn parse_input_element(
    el: &Value,
    block_id: &str,
) -> Option<(BlockActionElement, bool, Option<String>)> {
    let element_type = el.get("type").and_then(Value::as_str)?;
    let action_id = el
        .get("action_id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or("input")
        .to_string();
    let multiline = el
        .get("multiline")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let placeholder = text_of(el.get("placeholder"));
    let initial_value = el
        .get("initial_value")
        .and_then(Value::as_str)
        .or_else(|| el.get("initial_date").and_then(Value::as_str))
        .or_else(|| el.get("initial_time").and_then(Value::as_str))
        .or_else(|| el.pointer("/initial_option/value").and_then(Value::as_str))
        .map(str::to_string);
    let options: Vec<BlockActionOption> = el
        .get("options")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|o| {
                    Some(BlockActionOption {
                        text: text_of(o.get("text"))?,
                        value: o.get("value").and_then(Value::as_str)?.to_string(),
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    Some((
        BlockActionElement {
            element_type: element_type.to_string(),
            action_id,
            block_id: block_id.to_string(),
            text: placeholder.clone(),
            value: None,
            style: None,
            url: None,
            initial_value,
            initial_values: Vec::new(),
            options,
        },
        multiline,
        placeholder,
    ))
}

/// Parses a Slack Block Kit `view` object (`home` tab or `modal` dialog).
pub fn parse_app_view_surface(view: &Value) -> Option<AppViewSurface> {
    let blocks_arr = view.get("blocks").and_then(Value::as_array)?;
    let view_type = view
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or("modal")
        .to_string();
    let view_id = view
        .get("id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or("view_local")
        .to_string();
    let title = text_of(view.get("title")).unwrap_or_else(|| {
        if view_type == "home" {
            "App Home".to_string()
        } else {
            "App Modal".to_string()
        }
    });

    let mut blocks = Vec::new();
    for (idx, b) in blocks_arr.iter().enumerate() {
        let block_type = b.get("type").and_then(Value::as_str).unwrap_or("");
        let block_id = b
            .get("block_id")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| format!("block_{idx}"));

        match block_type {
            "header" | "section" => {
                let wrapper = json!({ "blocks": [b] });
                blocks.push(AppViewBlock {
                    block_type: block_type.to_string(),
                    block_id,
                    text: text_of(b.get("text")),
                    label: None,
                    hint: None,
                    optional: false,
                    multiline: false,
                    placeholder: None,
                    input_element: None,
                    actions: extract_block_actions(&wrapper),
                });
            }
            "divider" => {
                blocks.push(AppViewBlock {
                    block_type: "divider".into(),
                    block_id,
                    text: None,
                    label: None,
                    hint: None,
                    optional: false,
                    multiline: false,
                    placeholder: None,
                    input_element: None,
                    actions: Vec::new(),
                });
            }
            "context" => {
                let text = b
                    .get("elements")
                    .and_then(Value::as_array)
                    .map(|els| {
                        els.iter()
                            .filter_map(|e| text_of(Some(e)))
                            .collect::<Vec<_>>()
                            .join(" · ")
                    })
                    .filter(|s| !s.is_empty());
                blocks.push(AppViewBlock {
                    block_type: "context".into(),
                    block_id,
                    text,
                    label: None,
                    hint: None,
                    optional: false,
                    multiline: false,
                    placeholder: None,
                    input_element: None,
                    actions: Vec::new(),
                });
            }
            "actions" => {
                let wrapper = json!({ "blocks": [b] });
                let actions = extract_block_actions(&wrapper);
                if !actions.is_empty() {
                    blocks.push(AppViewBlock {
                        block_type: "actions".into(),
                        block_id,
                        text: None,
                        label: None,
                        hint: None,
                        optional: false,
                        multiline: false,
                        placeholder: None,
                        input_element: None,
                        actions,
                    });
                }
            }
            "input" => {
                if let Some(el) = b.get("element") {
                    if let Some((input_el, multiline, placeholder)) =
                        parse_input_element(el, &block_id)
                    {
                        blocks.push(AppViewBlock {
                            block_type: "input".into(),
                            block_id,
                            text: None,
                            label: text_of(b.get("label")),
                            hint: text_of(b.get("hint")),
                            optional: b.get("optional").and_then(Value::as_bool).unwrap_or(false),
                            multiline,
                            placeholder,
                            input_element: Some(input_el),
                            actions: Vec::new(),
                        });
                    }
                }
            }
            _ => {}
        }
    }

    Some(AppViewSurface {
        view_id,
        view_type,
        title,
        submit_label: text_of(view.get("submit")),
        close_label: text_of(view.get("close")),
        callback_id: view
            .get("callback_id")
            .and_then(Value::as_str)
            .map(str::to_string),
        app_id: view
            .get("app_id")
            .and_then(Value::as_str)
            .map(str::to_string),
        blocks,
    })
}

/// Builds Slack's `state.values` JSON map from submitted modal form entries.
pub fn build_modal_state_values(entries: &HashMap<String, HashMap<String, Value>>) -> Value {
    json!({ "values": entries })
}

#[tauri::command]
pub async fn get_app_home_view(
    workspace_id: String,
    bot_user_id: String,
    state: State<'_, AppState>,
) -> AppResult<Option<AppViewSurface>> {
    if bot_user_id.trim().is_empty() {
        return Ok(None);
    }
    let client = build_client(&state, &workspace_id)?;
    let user_resp = client
        .call("users.info", &[("user", bot_user_id.clone())])
        .await?;
    let app_id = user_resp
        .pointer("/user/profile/api_app_id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty());
    let Some(app_id) = app_id else {
        return Ok(None);
    };

    let resp = client
        .call("apps.views.get", &[("app_id", app_id.to_string())])
        .await;
    match resp {
        Ok(payload) => Ok(payload.get("view").and_then(parse_app_view_surface)),
        Err(_) => Ok(None),
    }
}

#[tauri::command]
pub async fn submit_app_modal(
    workspace_id: String,
    view_id: String,
    values: HashMap<String, HashMap<String, Value>>,
    state: State<'_, AppState>,
) -> AppResult<Option<AppViewSurface>> {
    if view_id.trim().is_empty() {
        return Err(AppError::Internal("Missing modal view_id.".into()));
    }
    let client = build_client(&state, &workspace_id)?;
    let state_json = build_modal_state_values(&values).to_string();
    let resp = client
        .call(
            "views.submit",
            &[("view_id", view_id), ("state", state_json)],
        )
        .await?;
    Ok(resp.get("view").and_then(parse_app_view_surface))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_app_modal_with_inputs_and_actions() {
        let raw = json!({
            "id": "V_DEPLOY_1",
            "type": "modal",
            "callback_id": "deploy_modal",
            "title": { "type": "plain_text", "text": "Approve Deployment" },
            "submit": { "type": "plain_text", "text": "Deploy Now" },
            "close": { "type": "plain_text", "text": "Cancel" },
            "blocks": [
                { "type": "header", "text": { "type": "plain_text", "text": "Release v0.2.0" } },
                { "type": "divider" },
                {
                    "type": "input",
                    "block_id": "notes_blk",
                    "label": { "type": "plain_text", "text": "Release Notes" },
                    "element": {
                        "type": "plain_text_input",
                        "action_id": "notes_input",
                        "multiline": true,
                        "placeholder": { "type": "plain_text", "text": "Summary..." }
                    }
                }
            ]
        });

        let parsed = parse_app_view_surface(&raw).expect("valid modal");
        assert_eq!(parsed.view_id, "V_DEPLOY_1");
        assert_eq!(parsed.submit_label.as_deref(), Some("Deploy Now"));
        assert_eq!(parsed.blocks.len(), 3);
        assert_eq!(parsed.blocks[2].block_type, "input");
        assert!(parsed.blocks[2].multiline);
        assert_eq!(
            parsed.blocks[2].input_element.as_ref().unwrap().action_id,
            "notes_input"
        );
    }
}
