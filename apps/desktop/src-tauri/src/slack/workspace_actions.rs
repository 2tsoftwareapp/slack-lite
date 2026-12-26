use std::collections::HashMap;

use serde_json::Value;

use crate::error::{AppError, AppResult};
use crate::models::{CachedUser, Conversation, ConversationType};
use crate::slack::client::SlackApiClient;
use crate::slack::parsers::parse_conversation;

impl SlackApiClient {
    /// Lists public channels in the workspace (including channels the user has not joined yet)
    /// for the "Browse / Add channels" modal.
    pub async fn browse_public_channels(
        &self,
        workspace_id: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Vec<Conversation>> {
        let mut results = Vec::new();
        let mut cursor = String::new();
        let mut pages = 0;

        loop {
            let mut params = vec![
                ("types", "public_channel".to_string()),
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
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string);
            pages += 1;
            if next.is_none() || pages >= 3 {
                break;
            }
            cursor = next.unwrap_or_default();
        }
        Ok(results)
    }

    pub async fn join_channel(
        &self,
        workspace_id: &str,
        channel_id: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Conversation> {
        let data = self
            .call("conversations.join", &[("channel", channel_id.to_string())])
            .await?;
        let ch = data.get("channel").ok_or_else(|| AppError::SlackApi {
            method: "conversations.join".into(),
            code: "missing_channel".into(),
            hint: None,
        })?;
        let mut conv =
            parse_conversation(workspace_id, ch, users).ok_or_else(|| AppError::SlackApi {
                method: "conversations.join".into(),
                code: "invalid_channel".into(),
                hint: None,
            })?;
        conv.is_member = true;
        Ok(conv)
    }

    pub async fn leave_or_close_channel(&self, channel_id: &str, is_dm: bool) -> AppResult<()> {
        let method = if is_dm {
            "conversations.close"
        } else {
            "conversations.leave"
        };
        let _ = self
            .call(method, &[("channel", channel_id.to_string())])
            .await?;
        Ok(())
    }

    pub async fn open_dm_conversation(
        &self,
        workspace_id: &str,
        user_id: &str,
        users: &HashMap<String, CachedUser>,
    ) -> AppResult<Conversation> {
        let data = self
            .call("conversations.open", &[("users", user_id.to_string())])
            .await?;
        let ch = data.get("channel").ok_or_else(|| AppError::SlackApi {
            method: "conversations.open".into(),
            code: "missing_channel".into(),
            hint: None,
        })?;
        if let Some(mut conv) = parse_conversation(workspace_id, ch, users) {
            conv.is_member = true;
            return Ok(conv);
        }
        let id = ch
            .get("id")
            .and_then(Value::as_str)
            .ok_or_else(|| AppError::SlackApi {
                method: "conversations.open".into(),
                code: "missing_channel_id".into(),
                hint: None,
            })?
            .to_string();
        let user = users.get(user_id);
        Ok(Conversation {
            id,
            workspace_id: workspace_id.to_string(),
            name: user
                .map(CachedUser::preferred_name)
                .unwrap_or_else(|| user_id.to_string()),
            conversation_type: ConversationType::Im,
            topic: None,
            purpose: None,
            is_archived: false,
            is_member: true,
            num_members: None,
            dm_user_id: Some(user_id.to_string()),
            avatar_url: user.and_then(|u| u.avatar_url.clone()),
            is_bot: user.map(|u| u.is_bot).unwrap_or(false),
            last_message_ts: None,
            sort_order: None,
            has_unreads: false,
            mention_count: 0,
            section_name: None,
            is_ext_shared: false,
        })
    }
}
