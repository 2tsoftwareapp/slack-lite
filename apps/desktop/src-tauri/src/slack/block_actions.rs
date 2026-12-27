use serde_json::Value;

use crate::models::{BlockActionElement, BlockActionOption};

fn text_of(val: Option<&Value>) -> Option<String> {
    val.and_then(|v| v.get("text").and_then(Value::as_str).or_else(|| v.as_str()))
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn parse_options(el: &Value) -> Vec<BlockActionOption> {
    let mut out = Vec::new();
    if let Some(arr) = el.get("options").and_then(Value::as_array) {
        for opt in arr {
            if let (Some(text), Some(value)) = (
                text_of(opt.get("text")),
                opt.get("value").and_then(Value::as_str).map(str::to_string),
            ) {
                out.push(BlockActionOption { text, value });
            }
        }
    }
    if let Some(groups) = el.get("option_groups").and_then(Value::as_array) {
        for group in groups {
            if let Some(arr) = group.get("options").and_then(Value::as_array) {
                for opt in arr {
                    if let (Some(text), Some(value)) = (
                        text_of(opt.get("text")),
                        opt.get("value").and_then(Value::as_str).map(str::to_string),
                    ) {
                        out.push(BlockActionOption { text, value });
                    }
                }
            }
        }
    }
    out
}

fn parse_element(el: &Value, block_id: &str, fallback_idx: usize) -> Option<BlockActionElement> {
    let element_type = el.get("type").and_then(Value::as_str)?;
    if !matches!(
        element_type,
        "button" | "static_select" | "datepicker" | "timepicker" | "checkboxes" | "overflow"
    ) {
        return None;
    }

    let action_id = el
        .get("action_id")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("action_{fallback_idx}"));

    let text = text_of(el.get("text")).or_else(|| text_of(el.get("placeholder")));
    let value = el.get("value").and_then(Value::as_str).map(str::to_string);
    let style = el.get("style").and_then(Value::as_str).map(str::to_string);
    let url = el
        .get("url")
        .and_then(Value::as_str)
        .filter(|u| u.starts_with("https://") || u.starts_with("http://"))
        .map(str::to_string);

    let initial_value = el
        .get("initial_date")
        .and_then(Value::as_str)
        .or_else(|| el.get("initial_time").and_then(Value::as_str))
        .or_else(|| el.pointer("/initial_option/value").and_then(Value::as_str))
        .map(str::to_string);

    let initial_values: Vec<String> = el
        .get("initial_options")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|o| o.get("value").and_then(Value::as_str).map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    Some(BlockActionElement {
        element_type: element_type.to_string(),
        action_id,
        block_id: block_id.to_string(),
        text,
        value,
        style,
        url,
        initial_value,
        initial_values,
        options: parse_options(el),
    })
}

/// Extracts interactive Block Kit elements from `actions` blocks and `section.accessory`.
pub fn extract_block_actions(item: &Value) -> Vec<BlockActionElement> {
    let Some(blocks) = item.get("blocks").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut actions = Vec::new();
    for (b_idx, block) in blocks.iter().enumerate() {
        let block_id = block
            .get("block_id")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| format!("block_{b_idx}"));

        match block.get("type").and_then(Value::as_str).unwrap_or("") {
            "actions" => {
                if let Some(elements) = block.get("elements").and_then(Value::as_array) {
                    for (e_idx, el) in elements.iter().enumerate() {
                        if let Some(parsed) = parse_element(el, &block_id, e_idx) {
                            actions.push(parsed);
                        }
                    }
                }
            }
            "section" => {
                if let Some(acc) = block.get("accessory") {
                    if let Some(parsed) = parse_element(acc, &block_id, 0) {
                        actions.push(parsed);
                    }
                }
            }
            _ => {}
        }
    }
    actions
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn extracts_buttons_selects_pickers_checkboxes_and_overflow() {
        let msg = json!({
            "blocks": [
                {
                    "type": "section",
                    "block_id": "sec_1",
                    "text": { "type": "mrkdwn", "text": "Approve deploy?" },
                    "accessory": {
                        "type": "overflow",
                        "action_id": "more_opts",
                        "options": [
                            { "text": { "type": "plain_text", "text": "View logs" }, "value": "logs" }
                        ]
                    }
                },
                {
                    "type": "actions",
                    "block_id": "act_1",
                    "elements": [
                        {
                            "type": "button",
                            "action_id": "approve_btn",
                            "text": { "type": "plain_text", "text": "Approve" },
                            "style": "primary",
                            "value": "yes"
                        },
                        {
                            "type": "static_select",
                            "action_id": "env_select",
                            "placeholder": { "type": "plain_text", "text": "Select env" },
                            "initial_option": { "text": { "type": "plain_text", "text": "Prod" }, "value": "prod" },
                            "options": [
                                { "text": { "type": "plain_text", "text": "Prod" }, "value": "prod" },
                                { "text": { "type": "plain_text", "text": "Staging" }, "value": "staging" }
                            ]
                        },
                        {
                            "type": "datepicker",
                            "action_id": "deploy_date",
                            "initial_date": "2026-12-27"
                        },
                        {
                            "type": "checkboxes",
                            "action_id": "checks",
                            "initial_options": [
                                { "text": { "type": "plain_text", "text": "Run smoke" }, "value": "smoke" }
                            ],
                            "options": [
                                { "text": { "type": "plain_text", "text": "Run smoke" }, "value": "smoke" }
                            ]
                        }
                    ]
                }
            ]
        });

        let extracted = extract_block_actions(&msg);
        assert_eq!(extracted.len(), 5);
        assert_eq!(extracted[0].element_type, "overflow");
        assert_eq!(extracted[1].action_id, "approve_btn");
        assert_eq!(extracted[1].style.as_deref(), Some("primary"));
        assert_eq!(extracted[2].initial_value.as_deref(), Some("prod"));
        assert_eq!(extracted[3].initial_value.as_deref(), Some("2026-12-27"));
        assert_eq!(extracted[4].initial_values, vec!["smoke".to_string()]);
    }
}
