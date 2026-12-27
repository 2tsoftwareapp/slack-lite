use std::collections::HashMap;

use serde_json::Value;

use crate::error::{AppError, AppResult};
use crate::models::{CachedUser, Message};
use crate::slack::client::SlackApiClient;
use crate::slack::parsers::parse_message;

impl SlackApiClient {
    pub async fn post_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        thread_ts: Option<&str>,
        reply_broadcast: bool,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Message> {
        let mut params = vec![
            ("channel", channel_id.to_string()),
            ("text", text.to_string()),
        ];
        if let Some(t) = thread_ts {
            if !t.trim().is_empty() {
                params.push(("thread_ts", t.to_string()));
                if reply_broadcast {
                    params.push(("reply_broadcast", "true".to_string()));
                }
            }
        }

        let data = self.call("chat.postMessage", &params).await?;
        if let Some(msg_val) = data.get("message") {
            if let Some(msg) = parse_message(workspace_id, channel_id, msg_val, users) {
                return Ok(msg);
            }
        }

        let ts = data
            .get("ts")
            .and_then(Value::as_str)
            .ok_or_else(|| AppError::SlackApi {
                method: "chat.postMessage".into(),
                code: "missing_ts".into(),
                hint: None,
            })?
            .to_string();

        let created_at = ts
            .split('.')
            .next()
            .and_then(|s| s.parse::<i64>().ok())
            .unwrap_or(0);

        Ok(Message {
            workspace_id: workspace_id.to_string(),
            channel_id: channel_id.to_string(),
            ts,
            user_id: None,
            user_name: Some("You".to_string()),
            avatar_url: None,
            text: text.to_string(),
            thread_ts: thread_ts.map(str::to_string),
            reply_count: 0,
            latest_reply_ts: None,
            reply_users: vec![],
            edited_ts: None,
            deleted: false,
            reactions: vec![],
            files: vec![],
            attachments: vec![],
            block_actions: vec![],
            created_at,
        })
    }

    pub async fn update_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        text: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Message> {
        let params = vec![
            ("channel", channel_id.to_string()),
            ("ts", ts.to_string()),
            ("text", text.to_string()),
        ];
        let data = self.call("chat.update", &params).await?;
        if let Some(msg_val) = data.get("message") {
            if let Some(mut msg) = parse_message(workspace_id, channel_id, msg_val, users) {
                msg.ts = ts.to_string();
                return Ok(msg);
            }
        }
        let created_at = ts
            .split('.')
            .next()
            .and_then(|s| s.parse::<i64>().ok())
            .unwrap_or(0);
        Ok(Message {
            workspace_id: workspace_id.to_string(),
            channel_id: channel_id.to_string(),
            ts: ts.to_string(),
            user_id: None,
            user_name: None,
            avatar_url: None,
            text: text.to_string(),
            thread_ts: None,
            reply_count: 0,
            latest_reply_ts: None,
            reply_users: vec![],
            edited_ts: Some(ts.to_string()),
            deleted: false,
            reactions: vec![],
            files: vec![],
            attachments: vec![],
            block_actions: vec![],
            created_at,
        })
    }

    pub async fn delete_message(&self, channel_id: &str, ts: &str) -> AppResult<()> {
        let params = vec![("channel", channel_id.to_string()), ("ts", ts.to_string())];
        let _ = self.call("chat.delete", &params).await?;
        Ok(())
    }

    pub async fn toggle_reaction(&self, channel_id: &str, ts: &str, name: &str) -> AppResult<()> {
        let clean = name.trim_matches(':').to_string();
        let params = vec![
            ("channel", channel_id.to_string()),
            ("timestamp", ts.to_string()),
            ("name", clean),
        ];
        match self.call("reactions.add", &params).await {
            Ok(_) => Ok(()),
            Err(AppError::SlackApi { ref code, .. }) if code == "already_reacted" => {
                let _ = self.call("reactions.remove", &params).await?;
                Ok(())
            }
            Err(err) => Err(err),
        }
    }

    pub async fn search_messages(
        &self,
        workspace_id: &str,
        query: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Vec<Message>> {
        let params = vec![
            ("query", query.to_string()),
            ("count", "100".to_string()),
            ("sort", "timestamp".to_string()),
            ("sort_dir", "desc".to_string()),
        ];
        let data = self.call("search.messages", &params).await?;
        let mut out = Vec::new();
        if let Some(matches) = data.pointer("/messages/matches").and_then(Value::as_array) {
            for item in matches {
                let channel_id = item
                    .pointer("/channel/id")
                    .and_then(Value::as_str)
                    .unwrap_or("unknown");
                if let Some(msg) = parse_message(workspace_id, channel_id, item, users) {
                    out.push(msg);
                }
            }
        }
        Ok(out)
    }
}
