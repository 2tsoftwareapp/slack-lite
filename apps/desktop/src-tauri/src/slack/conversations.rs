use std::collections::HashMap;

use serde_json::Value;

use crate::error::AppResult;
use crate::models::{CachedUser, Conversation, MessagePage};
use crate::slack::client::SlackApiClient;
use crate::slack::parsers::{parse_conversation, parse_message};

impl SlackApiClient {
    pub async fn list_conversations(
        &self,
        workspace_id: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Vec<Conversation>> {
        let mut results = Vec::new();
        let mut cursor = String::new();
        let mut pages = 0;

        loop {
            let mut params = vec![
                (
                    "types",
                    "public_channel,private_channel,im,mpim".to_string(),
                ),
                ("exclude_archived", "true".to_string()),
                ("limit", "200".to_string()),
            ];
            if !cursor.is_empty() {
                params.push(("cursor", cursor.clone()));
            }

            let (data, from_user_conversations) =
                match self.call("users.conversations", &params).await {
                    Ok(d) => (d, true),
                    Err(_) => (self.call("conversations.list", &params).await?, false),
                };
            if let Some(channels) = data.get("channels").and_then(Value::as_array) {
                for ch in channels {
                    if let Some(mut conv) = parse_conversation(workspace_id, ch, users) {
                        if from_user_conversations {
                            conv.is_member = true;
                        }
                        if conv.is_member {
                            results.push(conv);
                        }
                    }
                }
            }

            let next = next_cursor_from(&data);
            pages += 1;
            if next.is_none() || pages >= 5 {
                break;
            }
            cursor = next.unwrap_or_default();
        }

        Ok(results)
    }

    pub async fn conversations_history(
        &self,
        workspace_id: &str,
        channel_id: &str,
        cursor: Option<&str>,
        limit: u32,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<MessagePage> {
        let mut params = vec![
            ("channel", channel_id.to_string()),
            ("limit", limit.clamp(1, 200).to_string()),
        ];
        if let Some(c) = cursor.filter(|s| !s.trim().is_empty()) {
            params.push(("cursor", c.to_string()));
        }

        let data = self.call("conversations.history", &params).await?;
        let mut messages = extract_messages(workspace_id, channel_id, &data, users);
        messages.reverse();

        Ok(MessagePage {
            messages,
            next_cursor: next_cursor_from(&data),
            has_more: data
                .get("has_more")
                .and_then(Value::as_bool)
                .unwrap_or(false),
            has_newer: false,
            from_cache: false,
        })
    }

    /// Fetches a window centered around `target_ts` from Slack `conversations.history`
    /// (`latest=target_ts&inclusive=true` + `oldest=target_ts`).
    pub async fn conversations_history_around(
        &self,
        workspace_id: &str,
        channel_id: &str,
        target_ts: &str,
        half_limit: u32,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Vec<crate::models::Message>> {
        let count = half_limit.clamp(5, 100).to_string();
        let before_params = vec![
            ("channel", channel_id.to_string()),
            ("latest", target_ts.to_string()),
            ("inclusive", "true".to_string()),
            ("limit", count.clone()),
        ];
        let before_data = self.call("conversations.history", &before_params).await?;
        let mut messages = extract_messages(workspace_id, channel_id, &before_data, users);
        messages.reverse();

        let after_params = vec![
            ("channel", channel_id.to_string()),
            ("oldest", target_ts.to_string()),
            ("inclusive", "false".to_string()),
            ("limit", count),
        ];
        if let Ok(after_data) = self.call("conversations.history", &after_params).await {
            let mut newer = extract_messages(workspace_id, channel_id, &after_data, users);
            newer.reverse();
            for msg in newer {
                if !messages.iter().any(|m| m.ts == msg.ts) {
                    messages.push(msg);
                }
            }
        }
        Ok(messages)
    }

    pub async fn conversations_replies(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
        cursor: Option<&str>,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<MessagePage> {
        let mut params = vec![
            ("channel", channel_id.to_string()),
            ("ts", thread_ts.to_string()),
            ("limit", "100".to_string()),
        ];
        if let Some(c) = cursor.filter(|s| !s.trim().is_empty()) {
            params.push(("cursor", c.to_string()));
        }

        let data = self.call("conversations.replies", &params).await?;
        let messages = extract_messages(workspace_id, channel_id, &data, users);

        Ok(MessagePage {
            messages,
            next_cursor: next_cursor_from(&data),
            has_more: data
                .get("has_more")
                .and_then(Value::as_bool)
                .unwrap_or(false),
            has_newer: false,
            from_cache: false,
        })
    }

    pub async fn mark_conversation(&self, channel_id: &str, ts: &str) -> AppResult<()> {
        let params = vec![("channel", channel_id.to_string()), ("ts", ts.to_string())];
        let _ = self.call("conversations.mark", &params).await?;
        Ok(())
    }

    pub async fn set_conversation_topic(&self, channel_id: &str, topic: &str) -> AppResult<String> {
        let params = vec![
            ("channel", channel_id.to_string()),
            ("topic", topic.to_string()),
        ];
        let data = self.call("conversations.setTopic", &params).await?;
        Ok(data
            .pointer("/channel/topic/value")
            .or_else(|| data.get("topic"))
            .and_then(Value::as_str)
            .unwrap_or(topic)
            .to_string())
    }

    pub async fn set_conversation_purpose(
        &self,
        channel_id: &str,
        purpose: &str,
    ) -> AppResult<String> {
        let params = vec![
            ("channel", channel_id.to_string()),
            ("purpose", purpose.to_string()),
        ];
        let data = self.call("conversations.setPurpose", &params).await?;
        Ok(data
            .pointer("/channel/purpose/value")
            .or_else(|| data.get("purpose"))
            .and_then(Value::as_str)
            .unwrap_or(purpose)
            .to_string())
    }
}

fn extract_messages(
    workspace_id: &str,
    channel_id: &str,
    data: &Value,
    users: &HashMap<String, CachedUser>,
) -> Vec<crate::models::Message> {
    data.get("messages")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(|item| parse_message(workspace_id, channel_id, item, users))
                .collect()
        })
        .unwrap_or_default()
}

fn next_cursor_from(data: &Value) -> Option<String> {
    data.pointer("/response_metadata/next_cursor")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}
