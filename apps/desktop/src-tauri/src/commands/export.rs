use std::path::PathBuf;

use chrono::{DateTime, Utc};
use serde_json::json;
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::models::{ExportArchiveResult, Message};
use crate::state::AppState;

fn exports_dir() -> PathBuf {
    dirs::download_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("SlackLite")
        .join("exports")
}

fn sanitize_slug(input: &str) -> String {
    let cleaned: String = input
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "channel".to_string()
    } else {
        trimmed.chars().take(48).collect()
    }
}

fn format_iso(created_at: i64) -> String {
    DateTime::<Utc>::from_timestamp(created_at, 0)
        .map(|dt| dt.format("%Y-%m-%dT%H:%M:%SZ").to_string())
        .unwrap_or_else(|| created_at.to_string())
}

fn format_date_and_time(created_at: i64) -> (String, String) {
    DateTime::<Utc>::from_timestamp(created_at, 0)
        .map(|dt| {
            (
                dt.format("%Y-%m-%d").to_string(),
                dt.format("%H:%M UTC").to_string(),
            )
        })
        .unwrap_or_else(|| ("Unknown date".to_string(), String::new()))
}

fn csv_escape(field: &str) -> String {
    if field.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_string()
    }
}

pub fn render_markdown(channel_name: &str, messages: &[Message], exported_at: &str) -> String {
    let mut out = format!(
        "# {channel_name} — Local Archive Export\n\n- **Exported:** {exported_at}\n- **Messages:** {}\n",
        messages.len()
    );
    let mut current_day = String::new();
    for msg in messages {
        let (day, time) = format_date_and_time(msg.created_at);
        if day != current_day {
            out.push_str(&format!("\n## {day}\n\n"));
            current_day = day;
        }
        let author = msg
            .user_name
            .as_deref()
            .or(msg.user_id.as_deref())
            .unwrap_or("Unknown");
        let thread_tag = match msg.thread_ts.as_deref() {
            Some(tts) if tts != msg.ts => " *(thread reply)*",
            _ => "",
        };
        out.push_str(&format!("### {author} · {time}{thread_tag}\n\n"));
        if !msg.text.trim().is_empty() {
            out.push_str(msg.text.trim());
            out.push_str("\n\n");
        }
        if !msg.files.is_empty() {
            let names: Vec<String> = msg
                .files
                .iter()
                .map(|f| format!("`{}`", f.title.as_deref().unwrap_or(&f.name)))
                .collect();
            out.push_str(&format!("_Attachments:_ {}\n\n", names.join(", ")));
        }
        if !msg.reactions.is_empty() {
            let reacts: Vec<String> = msg
                .reactions
                .iter()
                .map(|r| format!(":{}: ({})", r.name, r.count))
                .collect();
            out.push_str(&format!("_Reactions:_ {}\n\n", reacts.join(" ")));
        }
    }
    out
}

pub fn render_csv(messages: &[Message]) -> String {
    let mut out =
        String::from("ts,iso_time,user_id,user_name,thread_ts,reply_count,text,files,reactions\n");
    for msg in messages {
        let files = msg
            .files
            .iter()
            .map(|f| f.name.as_str())
            .collect::<Vec<_>>()
            .join("; ");
        let reactions = msg
            .reactions
            .iter()
            .map(|r| format!(":{}:({})", r.name, r.count))
            .collect::<Vec<_>>()
            .join(" ");
        let row = [
            csv_escape(&msg.ts),
            csv_escape(&format_iso(msg.created_at)),
            csv_escape(msg.user_id.as_deref().unwrap_or("")),
            csv_escape(msg.user_name.as_deref().unwrap_or("")),
            csv_escape(msg.thread_ts.as_deref().unwrap_or("")),
            msg.reply_count.to_string(),
            csv_escape(&msg.text),
            csv_escape(&files),
            csv_escape(&reactions),
        ];
        out.push_str(&row.join(","));
        out.push('\n');
    }
    out
}

pub fn render_json(
    channel_id: &str,
    channel_name: &str,
    messages: &[Message],
    exported_at: &str,
) -> AppResult<String> {
    let payload = json!({
        "channel": channel_name,
        "channelId": channel_id,
        "exportedAt": exported_at,
        "messageCount": messages.len(),
        "messages": messages,
    });
    serde_json::to_string_pretty(&payload)
        .map_err(|e| AppError::Internal(format!("Failed to serialize export JSON: {e}")))
}

#[tauri::command]
pub async fn export_channel_archive(
    workspace_id: String,
    channel_id: String,
    channel_name: String,
    format: String,
    include_threads: bool,
    after_sec: Option<i64>,
    before_sec: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<ExportArchiveResult> {
    let fmt = format.trim().to_ascii_lowercase();
    let ext = match fmt.as_str() {
        "markdown" | "md" => "md",
        "json" => "json",
        "csv" => "csv",
        _ => {
            return Err(AppError::Internal(format!(
                "Unsupported export format '{format}'. Expected markdown, json, or csv."
            )))
        }
    };

    let messages = state
        .db
        .list_messages_for_export(
            &workspace_id,
            &channel_id,
            include_threads,
            after_sec,
            before_sec,
        )
        .await?;

    let now = Utc::now();
    let exported_at = now.format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let content = match ext {
        "md" => render_markdown(&channel_name, &messages, &exported_at),
        "json" => render_json(&channel_id, &channel_name, &messages, &exported_at)?,
        "csv" => render_csv(&messages),
        _ => unreachable!(),
    };

    let dir = exports_dir();
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| AppError::Internal(format!("Failed to create exports directory: {e}")))?;

    let file_name = format!(
        "{}-{}.{}",
        sanitize_slug(&channel_name),
        now.format("%Y%m%d-%H%M%S"),
        ext
    );
    let dest = dir.join(file_name);
    tokio::fs::write(&dest, content.as_bytes())
        .await
        .map_err(|e| AppError::Internal(format!("Failed to write export file: {e}")))?;

    Ok(ExportArchiveResult {
        path: dest.to_string_lossy().to_string(),
        bytes: content.len() as u64,
        message_count: messages.len(),
        format: if ext == "md" {
            "markdown".into()
        } else {
            ext.into()
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{MessageFile, Reaction};

    fn sample_message() -> Message {
        Message {
            workspace_id: "W1".into(),
            channel_id: "C1".into(),
            ts: "1700000100.000000".into(),
            user_id: Some("U1".into()),
            user_name: Some("Alice".into()),
            avatar_url: None,
            text: "Hello, \"world\"\nline 2".into(),
            thread_ts: None,
            reply_count: 1,
            latest_reply_ts: None,
            reply_users: vec![],
            edited_ts: None,
            deleted: false,
            reactions: vec![Reaction {
                name: "tada".into(),
                count: 2,
                users: vec!["U1".into()],
            }],
            files: vec![MessageFile {
                id: "F1".into(),
                name: "spec.pdf".into(),
                title: Some("Architecture Spec".into()),
                mimetype: Some("application/pdf".into()),
                filetype: Some("pdf".into()),
                size: Some(128),
                url_private: None,
                thumb_url: None,
                text_preview: None,
            }],
            attachments: vec![],
            block_actions: vec![],
            created_at: 1_700_000_100,
        }
    }

    #[test]
    fn formats_markdown_json_and_csv_cleanly() {
        let msgs = vec![sample_message()];
        let md = render_markdown("#alpha-dev", &msgs, "2026-12-27T08:00:00Z");
        assert!(md.contains("# #alpha-dev — Local Archive Export"));
        assert!(md.contains("### Alice ·"));
        assert!(md.contains("`Architecture Spec`"));
        assert!(md.contains(":tada: (2)"));

        let csv = render_csv(&msgs);
        assert!(csv.starts_with(
            "ts,iso_time,user_id,user_name,thread_ts,reply_count,text,files,reactions\n"
        ));
        assert!(csv.contains("\"Hello, \"\"world\"\"\nline 2\""));

        let json_str = render_json("C1", "#alpha-dev", &msgs, "2026-12-27T08:00:00Z").unwrap();
        assert!(json_str.contains("\"messageCount\": 1"));
        assert!(json_str.contains("\"channelId\": \"C1\""));
    }
}
