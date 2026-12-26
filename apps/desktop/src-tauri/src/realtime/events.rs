use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RealtimeStatus {
    pub connected: bool,
    pub workspace_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum RealtimeEvent {
    #[serde(rename_all = "camelCase")]
    Connected { workspace_id: String },
    #[serde(rename_all = "camelCase")]
    Disconnected {
        workspace_id: String,
        reason: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    Message {
        workspace_id: String,
        channel_id: String,
        ts: String,
        thread_ts: Option<String>,
        user_id: Option<String>,
        text: String,
    },
    #[serde(rename_all = "camelCase")]
    MessageChanged {
        workspace_id: String,
        channel_id: String,
        ts: String,
        text: String,
        edited_ts: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    MessageDeleted {
        workspace_id: String,
        channel_id: String,
        ts: String,
    },
    #[serde(rename_all = "camelCase")]
    ReactionAdded {
        workspace_id: String,
        channel_id: String,
        ts: String,
        reaction: String,
        user_id: String,
    },
    #[serde(rename_all = "camelCase")]
    ReactionRemoved {
        workspace_id: String,
        channel_id: String,
        ts: String,
        reaction: String,
        user_id: String,
    },
    #[serde(rename_all = "camelCase")]
    UserTyping {
        workspace_id: String,
        channel_id: String,
        user_id: String,
    },
    #[serde(rename_all = "camelCase")]
    ChannelMarked {
        workspace_id: String,
        channel_id: String,
        ts: String,
    },
    #[serde(rename_all = "camelCase")]
    PresenceChange {
        workspace_id: String,
        user_id: String,
        presence: String,
    },
}

fn str_field<'a>(v: &'a Value, key: &str) -> Option<&'a str> {
    v.get(key).and_then(Value::as_str).filter(|s| !s.is_empty())
}

/// Parses a raw Slack RTM JSON frame into a typed `RealtimeEvent`.
pub fn parse_rtm_frame(workspace_id: &str, raw: &str) -> Option<RealtimeEvent> {
    let v: Value = serde_json::from_str(raw).ok()?;
    let event_type = str_field(&v, "type")?;
    let ws = workspace_id.to_string();

    match event_type {
        "message" => {
            let channel_id = str_field(&v, "channel")?.to_string();
            match str_field(&v, "subtype") {
                Some("message_changed") => {
                    let msg = v.get("message")?;
                    let ts = str_field(msg, "ts")?.to_string();
                    let text = msg
                        .get("text")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                        .to_string();
                    let edited_ts = msg
                        .get("edited")
                        .and_then(|e| str_field(e, "ts"))
                        .map(str::to_string);
                    Some(RealtimeEvent::MessageChanged {
                        workspace_id: ws,
                        channel_id,
                        ts,
                        text,
                        edited_ts,
                    })
                }
                Some("message_deleted") => {
                    let ts = str_field(&v, "deleted_ts")
                        .or_else(|| v.get("previous_message").and_then(|m| str_field(m, "ts")))?
                        .to_string();
                    Some(RealtimeEvent::MessageDeleted {
                        workspace_id: ws,
                        channel_id,
                        ts,
                    })
                }
                Some("message_replied") => None,
                _ => {
                    let ts = str_field(&v, "ts")?.to_string();
                    let text = v
                        .get("text")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                        .to_string();
                    let thread_ts = str_field(&v, "thread_ts").map(str::to_string);
                    let user_id = str_field(&v, "user")
                        .or_else(|| str_field(&v, "bot_id"))
                        .map(str::to_string);
                    Some(RealtimeEvent::Message {
                        workspace_id: ws,
                        channel_id,
                        ts,
                        thread_ts,
                        user_id,
                        text,
                    })
                }
            }
        }
        "reaction_added" | "reaction_removed" => {
            let item = v.get("item")?;
            let channel_id = str_field(item, "channel")?.to_string();
            let ts = str_field(item, "ts")?.to_string();
            let reaction = str_field(&v, "reaction")?.to_string();
            let user_id = str_field(&v, "user")?.to_string();
            if event_type == "reaction_added" {
                Some(RealtimeEvent::ReactionAdded {
                    workspace_id: ws,
                    channel_id,
                    ts,
                    reaction,
                    user_id,
                })
            } else {
                Some(RealtimeEvent::ReactionRemoved {
                    workspace_id: ws,
                    channel_id,
                    ts,
                    reaction,
                    user_id,
                })
            }
        }
        "user_typing" => Some(RealtimeEvent::UserTyping {
            workspace_id: ws,
            channel_id: str_field(&v, "channel")?.to_string(),
            user_id: str_field(&v, "user")?.to_string(),
        }),
        "channel_marked" | "im_marked" | "group_marked" | "mpim_marked" => {
            Some(RealtimeEvent::ChannelMarked {
                workspace_id: ws,
                channel_id: str_field(&v, "channel")?.to_string(),
                ts: str_field(&v, "ts")?.to_string(),
            })
        }
        "presence_change" => Some(RealtimeEvent::PresenceChange {
            workspace_id: ws,
            user_id: str_field(&v, "user")?.to_string(),
            presence: str_field(&v, "presence")?.to_string(),
        }),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_core_slack_rtm_events() {
        let msg = r#"{"type":"message","channel":"C123","user":"U456","text":"hello world","ts":"1700000001.000100"}"#;
        assert_eq!(
            parse_rtm_frame("T1", msg),
            Some(RealtimeEvent::Message {
                workspace_id: "T1".into(),
                channel_id: "C123".into(),
                ts: "1700000001.000100".into(),
                thread_ts: None,
                user_id: Some("U456".into()),
                text: "hello world".into(),
            })
        );

        let react = r#"{"type":"reaction_added","user":"U456","reaction":"rocket","item":{"type":"message","channel":"C123","ts":"1700000001.000100"}}"#;
        assert_eq!(
            parse_rtm_frame("T1", react),
            Some(RealtimeEvent::ReactionAdded {
                workspace_id: "T1".into(),
                channel_id: "C123".into(),
                ts: "1700000001.000100".into(),
                reaction: "rocket".into(),
                user_id: "U456".into(),
            })
        );

        let typing = r#"{"type":"user_typing","channel":"C123","user":"U789"}"#;
        assert_eq!(
            parse_rtm_frame("T1", typing),
            Some(RealtimeEvent::UserTyping {
                workspace_id: "T1".into(),
                channel_id: "C123".into(),
                user_id: "U789".into(),
            })
        );

        let marked = r#"{"type":"im_marked","channel":"D111","ts":"1700000002.000100"}"#;
        assert_eq!(
            parse_rtm_frame("T1", marked),
            Some(RealtimeEvent::ChannelMarked {
                workspace_id: "T1".into(),
                channel_id: "D111".into(),
                ts: "1700000002.000100".into(),
            })
        );
    }
}
