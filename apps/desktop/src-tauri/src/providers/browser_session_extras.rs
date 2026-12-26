use std::collections::HashMap;

use crate::error::AppResult;
use crate::models::{
    ChannelBookmark, ChannelPin, ScheduledMessageResult, UploadedFileResult, UserDndInfo,
};
use crate::providers::browser_session::BrowserSessionProvider;

impl BrowserSessionProvider {
    pub(super) async fn list_pins_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Vec<ChannelPin>> {
        self.with_client(workspace_id, |client| async move {
            let users = self.ensure_users(workspace_id, &client, false).await?;
            client.list_pins(workspace_id, channel_id, &users).await
        })
        .await
    }

    pub(super) async fn add_pin_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.add_pin(channel_id, ts).await
        })
        .await
    }

    pub(super) async fn remove_pin_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.remove_pin(channel_id, ts).await
        })
        .await
    }

    pub(super) async fn list_bookmarks_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Vec<ChannelBookmark>> {
        self.with_client(workspace_id, |client| async move {
            client.list_bookmarks(channel_id).await
        })
        .await
    }

    pub(super) async fn list_custom_emojis_live(
        &self,
        workspace_id: &str,
    ) -> AppResult<HashMap<String, String>> {
        self.with_client(workspace_id, |client| async move {
            client.list_custom_emojis().await
        })
        .await
    }

    pub(super) async fn get_user_dnd_live(
        &self,
        workspace_id: &str,
        user_id: &str,
    ) -> AppResult<UserDndInfo> {
        self.with_client(workspace_id, |client| async move {
            client.get_user_dnd(user_id).await
        })
        .await
    }

    pub(super) async fn schedule_message_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        post_at: i64,
        thread_ts: Option<String>,
    ) -> AppResult<ScheduledMessageResult> {
        let tts = thread_ts.clone();
        self.with_client(workspace_id, |client| {
            let tts_inner = tts.clone();
            async move {
                client
                    .schedule_message(channel_id, text, post_at, tts_inner.as_deref())
                    .await
            }
        })
        .await
    }

    pub(super) async fn upload_file_bytes_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        file_name: &str,
        bytes: Vec<u8>,
        comment: Option<String>,
        thread_ts: Option<String>,
    ) -> AppResult<UploadedFileResult> {
        self.with_client(workspace_id, |client| {
            let b = bytes.clone();
            let c = comment.clone();
            let t = thread_ts.clone();
            async move {
                client
                    .upload_file_bytes(channel_id, file_name, b, c.as_deref(), t.as_deref())
                    .await
            }
        })
        .await
    }

    pub(super) async fn set_channel_topic_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        topic: &str,
    ) -> AppResult<String> {
        let updated = self
            .with_client(workspace_id, |client| async move {
                client.set_conversation_topic(channel_id, topic).await
            })
            .await?;
        let stored = (!updated.trim().is_empty()).then_some(updated.as_str());
        let _ = self
            .db
            .update_conversation_topic(workspace_id, channel_id, stored)
            .await;
        Ok(updated)
    }

    pub(super) async fn set_channel_purpose_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        purpose: &str,
    ) -> AppResult<String> {
        let updated = self
            .with_client(workspace_id, |client| async move {
                client.set_conversation_purpose(channel_id, purpose).await
            })
            .await?;
        let stored = (!updated.trim().is_empty()).then_some(updated.as_str());
        let _ = self
            .db
            .update_conversation_purpose(workspace_id, channel_id, stored)
            .await;
        Ok(updated)
    }
}
