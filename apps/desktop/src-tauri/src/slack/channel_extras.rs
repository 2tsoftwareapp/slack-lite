use std::collections::HashMap;

use serde_json::{json, Value};

use crate::error::{AppError, AppResult};
use crate::models::{
    CachedUser, ChannelBookmark, ChannelPin, ScheduledMessageResult, UploadedFileResult,
    UserDndInfo,
};
use crate::slack::client::SlackApiClient;
use crate::slack::parsers::parse_message;

impl SlackApiClient {
    pub async fn list_pins(
        &self,
        workspace_id: &str,
        channel_id: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Vec<ChannelPin>> {
        let data = self
            .call("pins.list", &[("channel", channel_id.to_string())])
            .await?;
        let mut pins = Vec::new();
        if let Some(items) = data.get("items").and_then(Value::as_array) {
            for item in items {
                let Some(msg_val) = item.get("message") else {
                    continue;
                };
                if let Some(message) = parse_message(workspace_id, channel_id, msg_val, users) {
                    let pinned_by_id = item.get("created_by").and_then(Value::as_str);
                    let pinned_by = pinned_by_id.map(|uid| {
                        users
                            .get(uid)
                            .map(CachedUser::preferred_name)
                            .unwrap_or_else(|| uid.to_string())
                    });
                    pins.push(ChannelPin {
                        channel_id: channel_id.to_string(),
                        message,
                        pinned_by,
                        created: item.get("created").and_then(Value::as_i64),
                    });
                }
            }
        }
        Ok(pins)
    }

    pub async fn add_pin(&self, channel_id: &str, ts: &str) -> AppResult<()> {
        self.call(
            "pins.add",
            &[
                ("channel", channel_id.to_string()),
                ("timestamp", ts.to_string()),
            ],
        )
        .await?;
        Ok(())
    }

    pub async fn remove_pin(&self, channel_id: &str, ts: &str) -> AppResult<()> {
        self.call(
            "pins.remove",
            &[
                ("channel", channel_id.to_string()),
                ("timestamp", ts.to_string()),
            ],
        )
        .await?;
        Ok(())
    }

    pub async fn list_bookmarks(&self, channel_id: &str) -> AppResult<Vec<ChannelBookmark>> {
        let data = self
            .call("bookmarks.list", &[("channel_id", channel_id.to_string())])
            .await?;
        let mut bookmarks = Vec::new();
        if let Some(items) = data.get("bookmarks").and_then(Value::as_array) {
            for item in items {
                let Some(id) = item.get("id").and_then(Value::as_str) else {
                    continue;
                };
                let title = item
                    .get("title")
                    .and_then(Value::as_str)
                    .unwrap_or("Bookmark")
                    .to_string();
                let link = item
                    .get("link")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_string();
                if link.is_empty() {
                    continue;
                }
                bookmarks.push(ChannelBookmark {
                    id: id.to_string(),
                    channel_id: channel_id.to_string(),
                    title,
                    link,
                    emoji: item
                        .get("emoji")
                        .and_then(Value::as_str)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string),
                    icon_url: item
                        .get("icon_url")
                        .and_then(Value::as_str)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string),
                    bookmark_type: item
                        .get("type")
                        .and_then(Value::as_str)
                        .unwrap_or("link")
                        .to_string(),
                });
            }
        }
        Ok(bookmarks)
    }

    pub async fn list_custom_emojis(&self) -> AppResult<HashMap<String, String>> {
        let data = self.call("emoji.list", &[]).await?;
        let mut raw = HashMap::new();
        if let Some(obj) = data.get("emoji").and_then(Value::as_object) {
            for (k, v) in obj {
                if let Some(url) = v.as_str() {
                    raw.insert(k.clone(), url.to_string());
                }
            }
        }
        Ok(resolve_emoji_aliases(&raw))
    }

    pub async fn get_user_dnd(&self, user_id: &str) -> AppResult<UserDndInfo> {
        let data = self
            .call("dnd.info", &[("user", user_id.to_string())])
            .await?;
        Ok(UserDndInfo {
            dnd_enabled: data
                .get("dnd_enabled")
                .and_then(Value::as_bool)
                .unwrap_or(false),
            snooze_enabled: data
                .get("snooze_enabled")
                .and_then(Value::as_bool)
                .unwrap_or(false),
            snooze_endtime: data.get("snooze_endtime").and_then(Value::as_i64),
            next_dnd_start_ts: data.get("next_dnd_start_ts").and_then(Value::as_i64),
            next_dnd_end_ts: data.get("next_dnd_end_ts").and_then(Value::as_i64),
        })
    }

    pub async fn schedule_message(
        &self,
        channel_id: &str,
        text: &str,
        post_at: i64,
        thread_ts: Option<&str>,
    ) -> AppResult<ScheduledMessageResult> {
        let mut params = vec![
            ("channel", channel_id.to_string()),
            ("text", text.to_string()),
            ("post_at", post_at.to_string()),
        ];
        if let Some(tts) = thread_ts {
            params.push(("thread_ts", tts.to_string()));
        }
        let data = self.call("chat.scheduleMessage", &params).await?;
        let scheduled_message_id = data
            .get("scheduled_message_id")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        Ok(ScheduledMessageResult {
            scheduled_message_id,
            channel_id: channel_id.to_string(),
            post_at: data
                .get("post_at")
                .and_then(Value::as_i64)
                .unwrap_or(post_at),
        })
    }

    pub async fn upload_file_bytes(
        &self,
        channel_id: &str,
        file_name: &str,
        bytes: Vec<u8>,
        comment: Option<&str>,
        thread_ts: Option<&str>,
    ) -> AppResult<UploadedFileResult> {
        if bytes.is_empty() {
            return Err(AppError::Internal("Cannot upload empty file".into()));
        }
        let safe_name = file_name.trim();
        let final_name = if safe_name.is_empty() {
            "attachment.bin"
        } else {
            safe_name
        };

        let url_resp = self
            .call(
                "files.getUploadURLExternal",
                &[
                    ("filename", final_name.to_string()),
                    ("length", bytes.len().to_string()),
                ],
            )
            .await?;

        let upload_url = url_resp
            .get("upload_url")
            .and_then(Value::as_str)
            .ok_or_else(|| AppError::Internal("Slack did not return upload_url".into()))?;
        let file_id = url_resp
            .get("file_id")
            .and_then(Value::as_str)
            .ok_or_else(|| AppError::Internal("Slack did not return file_id".into()))?
            .to_string();

        let http = reqwest::Client::new();
        let upload_res = http
            .post(upload_url)
            .body(bytes)
            .send()
            .await
            .map_err(|e| AppError::Network(format!("File upload failed: {e}")))?;
        if !upload_res.status().is_success() {
            return Err(AppError::Network(format!(
                "File upload rejected with HTTP {}",
                upload_res.status().as_u16()
            )));
        }

        let files_json = json!([{ "id": file_id, "title": final_name }]).to_string();
        let mut complete_params = vec![
            ("files", files_json),
            ("channel_id", channel_id.to_string()),
        ];
        if let Some(c) = comment.filter(|s| !s.trim().is_empty()) {
            complete_params.push(("initial_comment", c.to_string()));
        }
        if let Some(tts) = thread_ts.filter(|s| !s.trim().is_empty()) {
            complete_params.push(("thread_ts", tts.to_string()));
        }
        self.call("files.completeUploadExternal", &complete_params)
            .await?;

        Ok(UploadedFileResult {
            file_id,
            title: final_name.to_string(),
        })
    }
}

fn resolve_emoji_aliases(raw: &HashMap<String, String>) -> HashMap<String, String> {
    let mut resolved = HashMap::with_capacity(raw.len());
    for (name, val) in raw {
        let mut current = val.as_str();
        let mut hops = 0;
        while let Some(target) = current.strip_prefix("alias:") {
            hops += 1;
            if hops > 5 {
                break;
            }
            match raw.get(target) {
                Some(next) => current = next.as_str(),
                None => break,
            }
        }
        if current.starts_with("https://") {
            resolved.insert(name.clone(), current.to_string());
        }
    }
    resolved
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_chained_emoji_aliases_to_https_urls() {
        let mut raw = HashMap::new();
        raw.insert(
            "party".into(),
            "https://emoji.slack-edge.com/T1/party.gif".into(),
        );
        raw.insert("party2".into(), "alias:party".into());
        raw.insert("broken".into(), "alias:missing".into());
        let resolved = resolve_emoji_aliases(&raw);
        assert_eq!(
            resolved.get("party2").map(String::as_str),
            Some("https://emoji.slack-edge.com/T1/party.gif")
        );
        assert!(!resolved.contains_key("broken"));
    }
}
