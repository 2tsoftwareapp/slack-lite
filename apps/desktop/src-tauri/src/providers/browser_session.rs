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
    db: LocalDatabase,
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
    async fn with_client<T, F, Fut>(&self, workspace_id: &str, op: F) -> AppResult<T>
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

    async fn ensure_users(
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
        let cached = self.db.list_conversations(workspace_id).await?;
        if !force_refresh {
            let has_order_metadata = cached
                .iter()
                .any(|c| c.last_message_ts.is_some() || c.sort_order.is_some());
            if !cached.is_empty() && has_order_metadata {
                return Ok(cached);
            }
        }

        let fetched_result = self
            .with_client(workspace_id, |client| async move {
                let users = self.ensure_users(workspace_id, &client, force_refresh).await?;
                let mut fetched = client.list_conversations(workspace_id, &users).await?;
                let sidebar = client.fetch_sidebar_metadata().await;

                for conv in &mut fetched {
                    if let Some(act) = sidebar.activity.get(&conv.id) {
                        if act.last_message_ts.is_some() {
                            conv.last_message_ts = act.last_message_ts.clone();
                        }
                        conv.has_unreads = act.has_unreads;
                        conv.mention_count = act.mention_count;
                    }
                    if let Some(place) = sidebar.placements.get(&conv.id) {
                        conv.sort_order = Some(place.sort_order);
                        conv.section_name = place.section_name.clone();
                    }
                }
                Ok(fetched)
            })
            .await;

        let fetched = match fetched_result {
            Ok(list) => list,
            Err(err) if !force_refresh && !cached.is_empty() => {
                tracing::warn!(workspace_id, error = %err, "Using cached conversations after Slack error");
                return Ok(cached);
            }
            Err(err) => return Err(err),
        };

        self.db.upsert_conversations(&fetched).await?;
        self.db.list_conversations(workspace_id).await
    }

    async fn get_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        cursor: Option<String>,
        limit: u32,
        force_refresh: bool,
    ) -> AppResult<MessagePage> {
        let clamped_limit = limit.clamp(1, 200);
        if !force_refresh && cursor.is_none() {
            let cached = self
                .db
                .list_messages(workspace_id, channel_id, clamped_limit as i64)
                .await?;
            if !cached.is_empty() {
                return Ok(MessagePage {
                    messages: cached,
                    next_cursor: None,
                    has_more: false,
                    from_cache: true,
                });
            }
        }

        let cursor_ref = cursor.clone();
        let page = self
            .with_client(workspace_id, |client| {
                let cursor_inner = cursor_ref.clone();
                async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    client
                        .conversations_history(
                            workspace_id,
                            channel_id,
                            cursor_inner.as_deref(),
                            clamped_limit,
                            &users,
                        )
                        .await
                }
            })
            .await?;

        self.db.upsert_messages(&page.messages).await?;
        if let Some(latest) = page.messages.last() {
            let _ = self
                .db
                .touch_conversation_latest_ts(workspace_id, channel_id, &latest.ts)
                .await;
        }
        let _ = self
            .db
            .set_sync_cursor(workspace_id, channel_id, page.next_cursor.as_deref())
            .await;

        Ok(page)
    }

    async fn send_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        thread_ts: Option<String>,
    ) -> AppResult<Message> {
        let users = self.db.get_users_map(workspace_id).await?;
        let msg = self
            .with_client(workspace_id, |client| {
                let thread = thread_ts.clone();
                let users_ref = users.clone();
                async move {
                    client
                        .post_message(workspace_id, channel_id, text, thread.as_deref(), &users_ref)
                        .await
                }
            })
            .await?;
        self.db.upsert_messages(std::slice::from_ref(&msg)).await?;
        let _ = self
            .db
            .touch_conversation_latest_ts(workspace_id, channel_id, &msg.ts)
            .await;
        Ok(msg)
    }

    async fn edit_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        text: &str,
    ) -> AppResult<Message> {
        let users = self.db.get_users_map(workspace_id).await?;
        let msg = self
            .with_client(workspace_id, |client| {
                let users_ref = users.clone();
                async move {
                    client
                        .update_message(workspace_id, channel_id, ts, text, &users_ref)
                        .await
                }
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
            client.add_reaction(channel_id, ts, name).await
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
        let users = self.db.get_users_map(workspace_id).await?;
        self.with_client(workspace_id, |client| {
            let cursor_inner = cursor.clone();
            let users_ref = users.clone();
            async move {
                client
                    .conversations_replies(
                        workspace_id,
                        channel_id,
                        thread_ts,
                        cursor_inner.as_deref(),
                        &users_ref,
                    )
                    .await
            }
        })
        .await
    }

    async fn search_messages(&self, workspace_id: &str, query: &str) -> AppResult<Vec<Message>> {
        let users = self.db.get_users_map(workspace_id).await?;
        let result = self
            .with_client(workspace_id, |client| {
                let users_ref = users.clone();
                async move { client.search_messages(workspace_id, query, &users_ref).await }
            })
            .await;
        match result {
            Ok(results) => Ok(results),
            Err(_) => self.db.search_cached_messages(workspace_id, query, 40).await,
        }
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
}
