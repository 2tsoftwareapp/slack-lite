use std::time::Duration;

use chrono::Utc;
use serde_json::{json, Value};

use crate::error::{AppError, AppResult};
use crate::models::{AiCatchupInputMessage, AiCatchupSummary};

const MAX_PROMPT_MESSAGES: usize = 80;
const MAX_PROMPT_CHARS: usize = 16_000;

pub fn build_catchup_prompt(scope_label: &str, messages: &[AiCatchupInputMessage]) -> String {
    let slice_start = messages.len().saturating_sub(MAX_PROMPT_MESSAGES);
    let mut transcript = String::new();
    for msg in &messages[slice_start..] {
        let clean = msg.text.replace('\n', " ").trim().to_string();
        if clean.is_empty() {
            continue;
        }
        let line = format!("- {}: {}\n", msg.author, clean);
        if transcript.len() + line.len() > MAX_PROMPT_CHARS {
            break;
        }
        transcript.push_str(&line);
    }
    format!(
        "Summarize the Slack conversation '{scope_label}'. Return strict JSON with keys:\n\
         {{\"headline\": string, \"bullets\": string[], \"actionItems\": string[]}}\n\
         Keep bullets concise (3-5 items) and extract concrete action items if any.\n\n\
         Messages:\n{transcript}"
    )
}

/// Parses model output (JSON or Markdown fallback) into an `AiCatchupSummary`.
pub fn parse_ai_summary_text(
    raw: &str,
    model_used: &str,
    message_count: usize,
) -> AiCatchupSummary {
    let trimmed = raw.trim();
    let json_candidate = trimmed
        .strip_prefix("```json")
        .or_else(|| trimmed.strip_prefix("```"))
        .map(|s| s.trim_end_matches("```").trim())
        .unwrap_or(trimmed);

    if let Ok(val) = serde_json::from_str::<Value>(json_candidate) {
        let headline = val
            .get("headline")
            .and_then(Value::as_str)
            .unwrap_or("Catch-up summary")
            .trim()
            .to_string();
        let bullets = val
            .get("bullets")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .filter_map(Value::as_str)
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        let action_items = val
            .get("actionItems")
            .or_else(|| val.get("action_items"))
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .filter_map(Value::as_str)
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        return AiCatchupSummary {
            headline,
            bullets,
            action_items,
            model_used: model_used.to_string(),
            message_count,
            generated_at: Utc::now().timestamp(),
        };
    }

    let lines: Vec<String> = trimmed
        .lines()
        .map(|l| {
            l.trim()
                .trim_start_matches(['-', '*', '•', '#'])
                .trim()
                .to_string()
        })
        .filter(|l| !l.is_empty())
        .collect();
    let headline = lines
        .first()
        .cloned()
        .unwrap_or_else(|| "Catch-up summary".into());
    let bullets = lines.into_iter().skip(1).take(6).collect();

    AiCatchupSummary {
        headline,
        bullets,
        action_items: Vec::new(),
        model_used: model_used.to_string(),
        message_count,
        generated_at: Utc::now().timestamp(),
    }
}

/// Optional Local / BYOK AI Catch-up command. Calls the user's configured Ollama,
/// OpenAI-compatible (LM Studio / OpenAI), or Gemini endpoint directly from Rust.
#[tauri::command]
pub async fn summarize_messages_ai(
    provider: String,
    base_url: String,
    model: String,
    api_key: Option<String>,
    scope_label: String,
    messages: Vec<AiCatchupInputMessage>,
) -> AppResult<AiCatchupSummary> {
    if messages.is_empty() {
        return Err(AppError::Internal(
            "No messages available to summarize.".into(),
        ));
    }
    let clean_url = base_url.trim().trim_end_matches('/');
    let clean_model = model.trim();
    if clean_url.is_empty() || clean_model.is_empty() {
        return Err(AppError::Internal(
            "Configure AI Base URL and Model in Settings -> AI Catch-up first.".into(),
        ));
    }

    let prompt = build_catchup_prompt(&scope_label, &messages);
    let http = reqwest::Client::builder()
        .timeout(Duration::from_secs(45))
        .build()
        .map_err(|e| AppError::Internal(format!("HTTP client error: {e}")))?;

    let raw_text = match provider.as_str() {
        "ollama" => {
            let endpoint = format!("{clean_url}/api/chat");
            let resp = http
                .post(&endpoint)
                .json(&json!({
                    "model": clean_model,
                    "stream": false,
                    "format": "json",
                    "messages": [{ "role": "user", "content": prompt }],
                }))
                .send()
                .await
                .map_err(|e| AppError::Network(format!("Ollama request failed: {e}")))?;
            if !resp.status().is_success() {
                return Err(AppError::Network(format!("Ollama HTTP {}", resp.status())));
            }
            let body: Value = resp
                .json()
                .await
                .map_err(|e| AppError::Internal(format!("Invalid Ollama JSON: {e}")))?;
            body.pointer("/message/content")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string()
        }
        "gemini" => {
            let key = api_key
                .as_deref()
                .map(str::trim)
                .filter(|k| !k.is_empty())
                .ok_or_else(|| AppError::Internal("Gemini API key is required.".into()))?;
            let endpoint =
                format!("{clean_url}/v1beta/models/{clean_model}:generateContent?key={key}");
            let resp = http
                .post(&endpoint)
                .json(&json!({
                    "contents": [{ "parts": [{ "text": prompt }] }],
                    "generationConfig": { "responseMimeType": "application/json" }
                }))
                .send()
                .await
                .map_err(|e| AppError::Network(format!("Gemini request failed: {e}")))?;
            if !resp.status().is_success() {
                return Err(AppError::Network(format!("Gemini HTTP {}", resp.status())));
            }
            let body: Value = resp
                .json()
                .await
                .map_err(|e| AppError::Internal(format!("Invalid Gemini JSON: {e}")))?;
            body.pointer("/candidates/0/content/parts/0/text")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string()
        }
        _ => {
            let endpoint = format!("{clean_url}/v1/chat/completions");
            let mut req = http.post(&endpoint).json(&json!({
                "model": clean_model,
                "messages": [{ "role": "user", "content": prompt }],
                "temperature": 0.2
            }));
            if let Some(key) = api_key.as_deref().map(str::trim).filter(|k| !k.is_empty()) {
                req = req.bearer_auth(key);
            }
            let resp = req
                .send()
                .await
                .map_err(|e| AppError::Network(format!("AI endpoint request failed: {e}")))?;
            if !resp.status().is_success() {
                return Err(AppError::Network(format!(
                    "AI endpoint HTTP {}",
                    resp.status()
                )));
            }
            let body: Value = resp
                .json()
                .await
                .map_err(|e| AppError::Internal(format!("Invalid AI JSON: {e}")))?;
            body.pointer("/choices/0/message/content")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string()
        }
    };

    Ok(parse_ai_summary_text(
        &raw_text,
        clean_model,
        messages.len(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_prompt_and_parses_structured_or_fallback_summary() {
        let msgs = vec![
            AiCatchupInputMessage {
                author: "Alice".into(),
                text: "Let's ship v0.2 on Friday".into(),
                ts: "1700000001.000100".into(),
            },
            AiCatchupInputMessage {
                author: "Bob".into(),
                text: "I will verify the signed dmg".into(),
                ts: "1700000002.000100".into(),
            },
        ];
        let prompt = build_catchup_prompt("#release", &msgs);
        assert!(prompt.contains("#release"));
        assert!(prompt.contains("Alice: Let's ship v0.2 on Friday"));

        let json_out = r#"```json
        {"headline":"Release v0.2 plan","bullets":["Shipping Friday"],"actionItems":["Bob verifies signed dmg"]}
        ```"#;
        let parsed = parse_ai_summary_text(json_out, "llama3.2", 2);
        assert_eq!(parsed.headline, "Release v0.2 plan");
        assert_eq!(parsed.bullets, vec!["Shipping Friday"]);
        assert_eq!(parsed.action_items, vec!["Bob verifies signed dmg"]);
    }
}
