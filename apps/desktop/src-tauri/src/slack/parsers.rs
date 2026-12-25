use std::collections::HashMap;

use serde_json::Value;

use crate::models::{CachedUser, Conversation, ConversationType, Message, Reaction};

pub fn parse_conversation(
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
    let dm_user = dm_user_id.as_deref().and_then(|uid| users.get(uid));
    let name = if is_im {
        dm_user
            .map(CachedUser::preferred_name)
            .or_else(|| dm_user_id.clone())
            .unwrap_or_else(|| id.clone())
    } else {
        ch.get("name")
            .and_then(Value::as_str)
            .map(str::to_string)
            .unwrap_or_else(|| id.clone())
    };
    let avatar_url = if is_im {
        dm_user.and_then(|u| u.avatar_url.clone())
    } else {
        None
    };
    let is_bot = if is_im {
        dm_user.map(|u| u.is_bot).unwrap_or(false)
            || dm_user_id.as_deref() == Some("USLACKBOT")
    } else {
        false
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
        avatar_url,
        is_bot,
        last_message_ts: ch
            .pointer("/latest/ts")
            .and_then(Value::as_str)
            .map(str::to_string),
        sort_order: None,
        has_unreads: false,
        mention_count: 0,
        section_name: None,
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
        .or_else(|| item.get("username").and_then(Value::as_str).map(str::to_string))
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
