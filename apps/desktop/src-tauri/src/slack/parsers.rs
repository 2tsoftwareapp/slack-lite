use std::collections::HashMap;

use regex::Regex;
use serde_json::Value;

use crate::models::{
    CachedUser, Conversation, ConversationType, Message, MessageAttachment, MessageFile, Reaction,
    ThreadParticipant,
};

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
        dm_user.map(|u| u.is_bot).unwrap_or(false) || dm_user_id.as_deref() == Some("USLACKBOT")
    } else {
        false
    };

    Some(Conversation {
        id,
        workspace_id: workspace_id.to_string(),
        name,
        conversation_type,
        topic: non_empty_str(ch.pointer("/topic/value")),
        purpose: non_empty_str(ch.pointer("/purpose/value")),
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
        last_message_ts: non_empty_str(ch.pointer("/latest/ts")),
        sort_order: None,
        has_unreads: false,
        mention_count: 0,
        section_name: None,
        is_ext_shared: ch
            .get("is_ext_shared")
            .and_then(Value::as_bool)
            .unwrap_or(false),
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
        .or_else(|| non_empty_str(item.get("username")))
        .or_else(|| non_empty_str(item.pointer("/bot_profile/name")))
        .or_else(|| user_id.clone());

    let avatar_url = cached_user.and_then(|u| u.avatar_url.clone());
    let blocks_text = crate::slack::blocks::extract_blocks_text(item);
    let raw_text = blocks_text
        .as_deref()
        .unwrap_or_else(|| item.get("text").and_then(Value::as_str).unwrap_or(""));
    let text = resolve_user_mentions(raw_text, users);

    let created_at = ts
        .split('.')
        .next()
        .and_then(|sec| sec.parse::<i64>().ok())
        .unwrap_or(0);

    let thread_ts = non_empty_str(item.get("thread_ts"))
        .or_else(|| extract_permalink_thread_ts(item.get("permalink")));

    let latest_reply_ts = non_empty_str(item.get("latest_reply"));
    let reply_users: Vec<ThreadParticipant> = item
        .get("reply_users")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .take(5)
                .map(|uid| {
                    let cached = users.get(uid);
                    ThreadParticipant {
                        user_id: uid.to_string(),
                        user_name: cached.map(CachedUser::preferred_name),
                        avatar_url: cached.and_then(|u| u.avatar_url.clone()),
                    }
                })
                .collect()
        })
        .unwrap_or_default();

    Some(Message {
        workspace_id: workspace_id.to_string(),
        channel_id: channel_id.to_string(),
        ts,
        user_id,
        user_name,
        avatar_url,
        text,
        thread_ts,
        reply_count: item.get("reply_count").and_then(Value::as_i64).unwrap_or(0),
        latest_reply_ts,
        reply_users,
        edited_ts: non_empty_str(item.pointer("/edited/ts")),
        deleted: false,
        reactions: parse_reactions(item),
        files: parse_files(item),
        attachments: parse_attachments(item),
        block_actions: crate::slack::block_actions::extract_block_actions(item),
        created_at,
    })
}

fn non_empty_str(val: Option<&Value>) -> Option<String> {
    val.and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .map(str::to_string)
}

fn extract_permalink_thread_ts(val: Option<&Value>) -> Option<String> {
    let raw = val.and_then(Value::as_str)?;
    let parsed = url::Url::parse(raw).ok()?;
    parsed
        .query_pairs()
        .find(|(k, _)| k == "thread_ts")
        .map(|(_, v)| v.into_owned())
        .filter(|s| !s.trim().is_empty())
}

fn resolve_user_mentions(raw: &str, users: &HashMap<String, CachedUser>) -> String {
    if !raw.contains("<@") || users.is_empty() {
        return raw.to_string();
    }
    let re = Regex::new(r"<@([UW][A-Z0-9]+)>").expect("valid mention regex");
    re.replace_all(raw, |caps: &regex::Captures| {
        let uid = &caps[1];
        if let Some(user) = users.get(uid) {
            format!("<@{}|{}>", uid, user.preferred_name())
        } else {
            caps[0].to_string()
        }
    })
    .into_owned()
}

fn parse_reactions(item: &Value) -> Vec<Reaction> {
    item.get("reactions")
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
        .unwrap_or_default()
}

fn parse_files(item: &Value) -> Vec<MessageFile> {
    item.get("files")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|f| {
                    let id = f.get("id").and_then(Value::as_str)?.to_string();
                    let name = non_empty_str(f.get("name"))
                        .or_else(|| non_empty_str(f.get("title")))
                        .unwrap_or_else(|| id.clone());
                    let url_private = non_empty_str(f.get("url_private_download"))
                        .or_else(|| non_empty_str(f.get("url_private")));
                    let thumb_url = non_empty_str(f.get("thumb_480"))
                        .or_else(|| non_empty_str(f.get("thumb_360")))
                        .or_else(|| non_empty_str(f.get("thumb_160")));
                    Some(MessageFile {
                        id,
                        name,
                        title: non_empty_str(f.get("title")),
                        mimetype: non_empty_str(f.get("mimetype")),
                        filetype: non_empty_str(f.get("filetype")),
                        size: f.get("size").and_then(Value::as_i64),
                        url_private,
                        thumb_url,
                        text_preview: file_text_preview(f),
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

/// Text Slack already extracted for snippets, posts and documents (cheap full-text content).
fn file_text_preview(f: &Value) -> Option<String> {
    ["plain_text", "preview_plain_text", "preview"]
        .iter()
        .find_map(|key| non_empty_str(f.get(*key)))
        .map(|text| text.chars().take(4000).collect())
}

fn parse_attachments(item: &Value) -> Vec<MessageAttachment> {
    item.get("attachments")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|a| MessageAttachment {
                    title: non_empty_str(a.get("title")),
                    title_link: non_empty_str(a.get("title_link"))
                        .or_else(|| non_empty_str(a.get("from_url"))),
                    text: non_empty_str(a.get("text")),
                    fallback: non_empty_str(a.get("fallback")),
                    service_name: non_empty_str(a.get("service_name")),
                    author_name: non_empty_str(a.get("author_name")),
                    image_url: non_empty_str(a.get("image_url"))
                        .or_else(|| non_empty_str(a.get("thumb_url"))),
                })
                .filter(|a| {
                    a.title.is_some()
                        || a.text.is_some()
                        || a.fallback.is_some()
                        || a.image_url.is_some()
                })
                .collect()
        })
        .unwrap_or_default()
}
