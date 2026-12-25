use std::collections::HashMap;

use serde_json::Value;

use crate::error::AppResult;
use crate::models::{CachedUser, Conversation, ConversationType, Message, MessagePage, Reaction};
use crate::slack::client::SlackApiClient;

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
                ("types", "public_channel,private_channel,im,mpim".to_string()),
                ("exclude_archived", "true".to_string()),
                ("limit", "200".to_string()),
            ];
            if !cursor.is_empty() {
                params.push(("cursor", cursor.clone()));
            }

            let data = self.call("conversations.list", &params).await?;
            if let Some(channels) = data.get("channels").and_then(Value::as_array) {
                for ch in channels {
                    if let Some(conv) = parse_conversation(workspace_id, ch, users) {
                        results.push(conv);
                    }
                }
            }

            let next = data
                .pointer("/response_metadata/next_cursor")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();

            pages += 1;
            if next.is_empty() || pages >= 5 {
                break;
            }
            cursor = next;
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
        if let Some(c) = cursor {
            if !c.trim().is_empty() {
                params.push(("cursor", c.to_string()));
            }
        }

        let data = self.call("conversations.history", &params).await?;
        let mut messages = Vec::new();
        if let Some(items) = data.get("messages").and_then(Value::as_array) {
            for item in items {
                if let Some(msg) = parse_message(workspace_id, channel_id, item, users) {
                    messages.push(msg);
                }
            }
        }
        // Slack returns newest first; UI displays chronological oldest -> newest.
        messages.reverse();

        let has_more = data
            .get("has_more")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        let next_cursor = data
            .pointer("/response_metadata/next_cursor")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        Ok(MessagePage {
            messages,
            next_cursor,
            has_more,
            from_cache: false,
        })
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
        if let Some(c) = cursor {
            if !c.trim().is_empty() {
                params.push(("cursor", c.to_string()));
            }
        }

        let data = self.call("conversations.replies", &params).await?;
        let mut messages = Vec::new();
        if let Some(items) = data.get("messages").and_then(Value::as_array) {
            for item in items {
                if let Some(msg) = parse_message(workspace_id, channel_id, item, users) {
                    messages.push(msg);
                }
            }
        }

        let has_more = data
            .get("has_more")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        let next_cursor = data
            .pointer("/response_metadata/next_cursor")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        Ok(MessagePage {
            messages,
            next_cursor,
            has_more,
            from_cache: false,
        })
    }
}

fn parse_conversation(
    workspace_id: &str,
    ch: &Value,
    users: &HashMap<String, CachedUser>,
) -> Option<Conversation> {
    let id = ch.get("id").and_then(Value::as_str)?.to_string();
    let is_im = ch.get("is_im").and_then(Value::as_bool).unwrap_or(false);
    let is_mpim = ch.get("is_mpim").and_then(Value::as_bool).unwrap_or(false);
    let is_private = ch
        .get("is_private")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let conversation_type = if is_im {
        ConversationType::Im
    } else if is_mpim {
        ConversationType::Mpim
    } else if is_private {
        ConversationType::PrivateChannel
    } else {
        ConversationType::PublicChannel
    };

    let dm_user_id = ch.get("user").and_then(Value::as_str).map(str::to_string);
    let name = if is_im {
        dm_user_id
            .as_deref()
            .and_then(|uid| users.get(uid).map(CachedUser::preferred_name))
            .or_else(|| dm_user_id.clone())
            .unwrap_or_else(|| id.clone())
    } else {
        ch.get("name")
            .and_then(Value::as_str)
            .map(str::to_string)
            .unwrap_or_else(|| id.clone())
    };

    let topic = ch
        .pointer("/topic/value")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .map(str::to_string);
    let purpose = ch
        .pointer("/purpose/value")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .map(str::to_string);

    Some(Conversation {
        id,
        workspace_id: workspace_id.to_string(),
        name,
        conversation_type,
        topic,
        purpose,
        is_archived: ch
            .get("is_archived")
            .and_then(Value::as_bool)
            .unwrap_or(false),
        is_member: ch
            .get("is_member")
            .and_then(Value::as_bool)
            .unwrap_or(is_im || is_mpim),
        num_members: ch.get("num_members").and_then(Value::as_i64),
        dm_user_id,
        last_message_ts: ch
            .pointer("/latest/ts")
            .and_then(Value::as_str)
            .map(str::to_string),
    })
}

pub fn parse_message(
    workspace_id: &str,
    channel_id: &str,
    item: &Value,
    users: &HashMap<String, CachedUser>,
) -> Option<Message> {
    let ts = item.get("ts").and_then(Value::as_str)?.to_string();
    let user_id = item
        .get("user")
        .and_then(Value::as_str)
        .or_else(|| item.get("bot_id").and_then(Value::as_str))
        .map(str::to_string);

    let cached_user = user_id.as_deref().and_then(|id| users.get(id));
    let user_name = cached_user
        .map(CachedUser::preferred_name)
        .or_else(|| {
            item.get("username")
                .and_then(Value::as_str)
                .map(str::to_string)
        })
        .or_else(|| {
            item.pointer("/bot_profile/name")
                .and_then(Value::as_str)
                .map(str::to_string)
        })
        .or_else(|| user_id.clone());

    let avatar_url = cached_user.and_then(|u| u.avatar_url.clone());

    let text = item
        .get("text")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();

    let thread_ts = item
        .get("thread_ts")
        .and_then(Value::as_str)
        .map(str::to_string);
    let reply_count = item
        .get("reply_count")
        .and_then(Value::as_i64)
        .unwrap_or(0);
    let edited_ts = item
        .pointer("/edited/ts")
        .and_then(Value::as_str)
        .map(str::to_string);

    let reactions = item
        .get("reactions")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|r| {
                    let name = r.get("name").and_then(Value::as_str)?.to_string();
                    let count = r.get("count").and_then(Value::as_i64).unwrap_or(0);
                    let r_users = r
                        .get("users")
                        .and_then(Value::as_array)
                        .map(|u| {
                            u.iter()
                                .filter_map(Value::as_str)
                                .map(str::to_string)
                                .collect()
                        })
                        .unwrap_or_default();
                    Some(Reaction {
                        name,
                        count,
                        users: r_users,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let created_at = ts
        .split('.')
        .next()
        .and_then(|sec| sec.parse::<i64>().ok())
        .unwrap_or(0);

    Some(Message {
        workspace_id: workspace_id.to_string(),
        channel_id: channel_id.to_string(),
        ts,
        user_id,
        user_name,
        avatar_url,
        text,
        thread_ts,
        reply_count,
        edited_ts,
        deleted: false,
        reactions,
        created_at,
    })
}
