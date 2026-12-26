use std::collections::HashMap;
use std::future::Future;
use std::path::Path;

use async_trait::async_trait;

use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::{CachedUser, Conversation, DownloadedFile, Message, MessagePage, Workspace};
use crate::providers::SlackProvider;
use crate::session::recovery::{is_recoverable_auth_error, SessionRecovery};
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

#[derive(Clone)]
pub struct BrowserSessionProvider {
    cred_store: CredentialStore,
    pub(super) db: LocalDatabase,
    recovery: SessionRecovery,
}

impl BrowserSessionProvider {
    pub fn new(cred_store: CredentialStore, db: LocalDatabase, recovery: SessionRecovery) -> Self {
        Self {
            cred_store,
            db,
            recovery,
        }
    }

    fn client_for(&self, workspace_id: &str) -> AppResult<SlackApiClient> {
        let creds = self
            .cred_store
            .load()?
            .ok_or_else(|| AppError::SessionExpired("missing_credentials".to_string()))?;
        let token = creds
            .token_for(workspace_id)
            .ok_or_else(|| AppError::SessionExpired("missing_workspace_token".to_string()))?;
        let ua = if creds.user_agent.is_empty() {
            DEFAULT_USER_AGENT.to_string()
        } else {
            creds.user_agent.clone()
        };
        SlackApiClient::new(token.to_string(), creds.cookie_header_for(workspace_id), ua)
    }

    /// Runs a Slack operation and transparently performs two-stage auto-recovery once
    /// if Slack returns an auth error (mirroring `2tsoftwareapp/slack-cli`).
    pub(super) async fn with_client<T, F, Fut>(&self, workspace_id: &str, op: F) -> AppResult<T>
    where
        F: Fn(SlackApiClient) -> Fut,
        Fut: Future<Output = AppResult<T>>,
    {
        let first_attempt = match self.client_for(workspace_id) {
            Ok(client) => op(client).await,
            Err(err) => Err(err),
        };

        match first_attempt {
            Ok(val) => Ok(val),
            Err(err) if is_recoverable_auth_error(&err) => {
                if self
                    .recovery
                    .recover_workspace(workspace_id, &self.cred_store, &self.db, false)
                    .await
                    .is_ok()
                {
                    let fresh_client = self.client_for(workspace_id)?;
                    return op(fresh_client).await;
                }
                Err(err)
            }
            Err(err) => Err(err),
        }
    }

    pub(super) async fn ensure_users(
        &self,
        workspace_id: &str,
        client: &SlackApiClient,
        force_refresh: bool,
    ) -> AppResult<HashMap<String, CachedUser>> {
        let existing = self.db.get_users_map(workspace_id).await?;
        if !existing.is_empty() && !force_refresh {
            return Ok(existing);
        }
        match client.list_users(workspace_id).await {
            Ok(users) => {
                let _ = self.db.upsert_users(&users).await;
                self.db.get_users_map(workspace_id).await
            }
            Err(_) => Ok(existing),
        }
    }
}

#[async_trait]
impl SlackProvider for BrowserSessionProvider {
    fn mode(&self) -> &'static str {
        "browser_session"
    }

    async fn get_workspaces(&self) -> AppResult<Vec<Workspace>> {
        self.db.list_workspaces().await
    }

    async fn get_conversations(
        &self,
        workspace_id: &str,
        force_refresh: bool,
    ) -> AppResult<Vec<Conversation>> {
        self.sync_conversations(workspace_id, force_refresh).await
    }

    async fn get_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        cursor: Option<String>,
        limit: u32,
        force_refresh: bool,
    ) -> AppResult<MessagePage> {
        self.sync_messages(workspace_id, channel_id, cursor, limit, force_refresh)
            .await
    }

    async fn get_messages_around(
        &self,
        workspace_id: &str,
        channel_id: &str,
        target_ts: &str,
        limit: u32,
    ) -> AppResult<MessagePage> {
        self.sync_messages_around(workspace_id, channel_id, target_ts, limit)
            .await
    }

    async fn send_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        thread_ts: Option<String>,
    ) -> AppResult<Message> {
        let msg = self
            .with_client(workspace_id, |client| {
                let thread = thread_ts.clone();
                async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    client
                        .post_message(workspace_id, channel_id, text, thread.as_deref(), &users)
                        .await
                }
            })
            .await?;

        self.db.upsert_messages(std::slice::from_ref(&msg)).await?;
        let _ = self
            .db
            .touch_conversation_latest_ts(workspace_id, channel_id, &msg.ts)
            .await;
        if let Some(ref parent_ts) = thread_ts {
            let _ = self
                .db
                .increment_parent_reply_count(workspace_id, channel_id, parent_ts)
                .await;
        }
        Ok(msg)
    }

    async fn edit_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        text: &str,
    ) -> AppResult<Message> {
        let msg = self
            .with_client(workspace_id, |client| async move {
                let users = self.ensure_users(workspace_id, &client, false).await?;
                client
                    .update_message(workspace_id, channel_id, ts, text, &users)
                    .await
            })
            .await?;
        self.db.upsert_messages(std::slice::from_ref(&msg)).await?;
        Ok(msg)
    }

    async fn delete_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.delete_message(channel_id, ts).await
        })
        .await?;
        self.db
            .mark_message_deleted(workspace_id, channel_id, ts)
            .await?;
        Ok(())
    }

    async fn add_reaction(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        name: &str,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.toggle_reaction(channel_id, ts, name).await
        })
        .await
    }

    async fn get_thread(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
        cursor: Option<String>,
    ) -> AppResult<MessagePage> {
        self.sync_thread(workspace_id, channel_id, thread_ts, cursor)
            .await
    }

    async fn search_messages(&self, workspace_id: &str, query: &str) -> AppResult<Vec<Message>> {
        self.sync_search(workspace_id, query).await
    }

    async fn download_file(
        &self,
        workspace_id: &str,
        file_url: &str,
        destination: &Path,
    ) -> AppResult<DownloadedFile> {
        self.with_client(workspace_id, |client| async move {
            client.download_file(file_url, destination).await
        })
        .await
    }

    async fn fetch_file_preview(
        &self,
        workspace_id: &str,
        file_url: &str,
    ) -> AppResult<crate::models::FilePreviewData> {
        self.with_client(workspace_id, |client| async move {
            client.fetch_file_preview(file_url).await
        })
        .await
    }

    async fn set_channel_starred(
        &self,
        workspace_id: &str,
        channel_id: &str,
        starred: bool,
    ) -> AppResult<()> {
        self.sync_star_channel(workspace_id, channel_id, starred)
            .await
    }

    async fn mark_channel_read(&self, workspace_id: &str, channel_id: &str) -> AppResult<()> {
        self.mark_channel_read_live(workspace_id, channel_id).await
    }

    async fn leave_channel(
        &self,
        workspace_id: &str,
        channel_id: &str,
        is_dm: bool,
    ) -> AppResult<()> {
        self.leave_channel_live(workspace_id, channel_id, is_dm)
            .await
    }

    async fn browse_channels(&self, workspace_id: &str) -> AppResult<Vec<Conversation>> {
        self.browse_channels_live(workspace_id).await
    }

    async fn join_channel(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Conversation> {
        self.join_channel_live(workspace_id, channel_id).await
    }

    async fn list_workspace_users(&self, workspace_id: &str) -> AppResult<Vec<CachedUser>> {
        self.list_workspace_users_live(workspace_id).await
    }

    async fn open_dm(&self, workspace_id: &str, user_id: &str) -> AppResult<Conversation> {
        self.open_dm_live(workspace_id, user_id).await
    }

    async fn list_pins(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Vec<crate::models::ChannelPin>> {
        self.list_pins_live(workspace_id, channel_id).await
    }

    async fn add_pin(&self, workspace_id: &str, channel_id: &str, ts: &str) -> AppResult<()> {
        self.add_pin_live(workspace_id, channel_id, ts).await
    }

    async fn remove_pin(&self, workspace_id: &str, channel_id: &str, ts: &str) -> AppResult<()> {
        self.remove_pin_live(workspace_id, channel_id, ts).await
    }

    async fn list_bookmarks(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Vec<crate::models::ChannelBookmark>> {
        self.list_bookmarks_live(workspace_id, channel_id).await
    }

    async fn list_custom_emojis(
        &self,
        workspace_id: &str,
    ) -> AppResult<std::collections::HashMap<String, String>> {
        self.list_custom_emojis_live(workspace_id).await
    }

    async fn get_user_dnd(
        &self,
        workspace_id: &str,
        user_id: &str,
    ) -> AppResult<crate::models::UserDndInfo> {
        self.get_user_dnd_live(workspace_id, user_id).await
    }

    async fn schedule_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        post_at: i64,
        thread_ts: Option<String>,
    ) -> AppResult<crate::models::ScheduledMessageResult> {
        self.schedule_message_live(workspace_id, channel_id, text, post_at, thread_ts)
            .await
    }

    async fn upload_file_bytes(
        &self,
        workspace_id: &str,
        channel_id: &str,
        file_name: &str,
        bytes: Vec<u8>,
        comment: Option<String>,
        thread_ts: Option<String>,
    ) -> AppResult<crate::models::UploadedFileResult> {
        self.upload_file_bytes_live(workspace_id, channel_id, file_name, bytes, comment, thread_ts)
            .await
    }

    async fn set_channel_topic(
        &self,
        workspace_id: &str,
        channel_id: &str,
        topic: &str,
    ) -> AppResult<String> {
        self.set_channel_topic_live(workspace_id, channel_id, topic)
            .await
    }

    async fn set_channel_purpose(
        &self,
        workspace_id: &str,
        channel_id: &str,
        purpose: &str,
    ) -> AppResult<String> {
        self.set_channel_purpose_live(workspace_id, channel_id, purpose)
            .await
    }
}
