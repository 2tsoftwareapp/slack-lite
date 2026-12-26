use crate::error::{AppError, AppResult};
use crate::models::{Conversation, Message, MessagePage};
use crate::providers::browser_session::BrowserSessionProvider;

const LOCAL_ARCHIVE_CURSOR_PREFIX: &str = "local:";

pub(super) fn is_offline_error(err: &AppError) -> bool {
    matches!(err, AppError::Network(_))
}

impl BrowserSessionProvider {
    /// Always syncs live conversations & sidebar metadata from Slack API into SQLite.
    /// Falls back to SQLite cache ONLY on network errors when offline.
    pub(super) async fn sync_conversations(
        &self,
        workspace_id: &str,
        force_refresh: bool,
    ) -> AppResult<Vec<Conversation>> {
        let fetched_result = self
            .with_client(workspace_id, |client| async move {
                let users = self
                    .ensure_users(workspace_id, &client, force_refresh)
                    .await?;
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

        match fetched_result {
            Ok(fetched) => {
                self.db.sync_conversations(workspace_id, &fetched).await?;
                self.db.list_conversations(workspace_id).await
            }
            Err(err) if !force_refresh && is_offline_error(&err) => {
                let cached = self.db.list_conversations(workspace_id).await?;
                if !cached.is_empty() {
                    tracing::warn!(workspace_id, error = %err, "Offline fallback: serving cached conversations");
                    return Ok(cached);
                }
                Err(err)
            }
            Err(err) => Err(err),
        }
    }

    /// Always fetches live messages from Slack `conversations.history`, syncs them permanently into
    /// SQLite, marks unread channels read (`conversations.mark`), and seamlessly bridges into the
    /// local SQLite archive once Slack's 90-day retention limit is reached.
    pub(super) async fn sync_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        cursor: Option<String>,
        limit: u32,
        force_refresh: bool,
    ) -> AppResult<MessagePage> {
        let clamped_limit = limit.clamp(1, 200);

        // Local archive pagination: serves messages older than Slack's 90-day cutoff from SQLite.
        if let Some(before_ts) = cursor
            .as_deref()
            .and_then(|c| c.strip_prefix(LOCAL_ARCHIVE_CURSOR_PREFIX))
        {
            return self
                .load_local_archive_page(workspace_id, channel_id, before_ts, clamped_limit as i64)
                .await;
        }

        let is_latest_page = cursor.is_none();
        let had_unreads = if is_latest_page {
            self.db
                .has_unread_conversation(workspace_id, channel_id)
                .await
                .unwrap_or(false)
        } else {
            false
        };

        let cursor_ref = cursor.clone();
        let page_result = self
            .with_client(workspace_id, |client| {
                let cursor_inner = cursor_ref.clone();
                async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    let page = client
                        .conversations_history(
                            workspace_id,
                            channel_id,
                            cursor_inner.as_deref(),
                            clamped_limit,
                            &users,
                        )
                        .await?;

                    if is_latest_page && had_unreads {
                        if let Some(latest) = page.messages.last() {
                            let _ = client.mark_conversation(channel_id, &latest.ts).await;
                        }
                    }
                    Ok(page)
                }
            })
            .await;

        let page = match page_result {
            Ok(page) => page,
            Err(err) if !force_refresh && is_latest_page && is_offline_error(&err) => {
                let cached = self
                    .db
                    .list_messages(workspace_id, channel_id, clamped_limit as i64)
                    .await?;
                if !cached.is_empty() {
                    let next_cursor = self
                        .resolve_next_cursor(workspace_id, channel_id, None, &cached)
                        .await;
                    tracing::warn!(workspace_id, channel_id, error = %err, "Offline fallback: serving cached messages");
                    return Ok(MessagePage {
                        messages: cached,
                        has_more: next_cursor.is_some(),
                        has_newer: false,
                        next_cursor,
                        from_cache: true,
                    });
                }
                return Err(err);
            }
            Err(err) => return Err(err),
        };

        self.db.upsert_messages(&page.messages).await?;
        if is_latest_page {
            if let Some(oldest_live) = page.messages.first() {
                let live_ts: Vec<String> = page.messages.iter().map(|m| m.ts.clone()).collect();
                let _ = self
                    .db
                    .prune_stale_root_messages(workspace_id, channel_id, &oldest_live.ts, &live_ts)
                    .await;
            }
        }
        if let Some(latest) = page.messages.last() {
            let _ = self
                .db
                .touch_conversation_latest_ts(workspace_id, channel_id, &latest.ts)
                .await;
        }
        if is_latest_page {
            let _ = self
                .db
                .mark_conversation_read(workspace_id, channel_id)
                .await;
            let _ = self
                .db
                .set_sync_cursor(workspace_id, channel_id, page.next_cursor.as_deref())
                .await;

            // Merge freshly synced Slack messages with any preserved >90-day local archive messages.
            let merged = self
                .db
                .list_messages(workspace_id, channel_id, clamped_limit as i64)
                .await?;
            let next_cursor = self
                .resolve_next_cursor(workspace_id, channel_id, page.next_cursor, &merged)
                .await;
            return Ok(MessagePage {
                messages: merged,
                has_more: next_cursor.is_some(),
                has_newer: false,
                next_cursor,
                from_cache: false,
            });
        }

        // For paginated Slack API pages: if Slack hit its 90-day limit, bridge to local SQLite archive.
        let next_cursor = self
            .resolve_next_cursor(workspace_id, channel_id, page.next_cursor, &page.messages)
            .await;
        Ok(MessagePage {
            messages: page.messages,
            has_more: next_cursor.is_some(),
            has_newer: false,
            next_cursor,
            from_cache: false,
        })
    }

    async fn load_local_archive_page(
        &self,
        workspace_id: &str,
        channel_id: &str,
        before_ts: &str,
        limit: i64,
    ) -> AppResult<MessagePage> {
        let messages = self
            .db
            .list_messages_before(workspace_id, channel_id, before_ts, limit)
            .await?;
        let next_cursor = self
            .local_cursor_if_older_exists(workspace_id, channel_id, &messages)
            .await;
        Ok(MessagePage {
            messages,
            has_more: next_cursor.is_some(),
            has_newer: false,
            next_cursor,
            from_cache: true,
        })
    }

    async fn resolve_next_cursor(
        &self,
        workspace_id: &str,
        channel_id: &str,
        slack_cursor: Option<String>,
        messages: &[Message],
    ) -> Option<String> {
        if slack_cursor.is_some() {
            return slack_cursor;
        }
        self.local_cursor_if_older_exists(workspace_id, channel_id, messages)
            .await
    }

    async fn local_cursor_if_older_exists(
        &self,
        workspace_id: &str,
        channel_id: &str,
        messages: &[Message],
    ) -> Option<String> {
        let oldest_ts = messages.first().map(|m| m.ts.as_str())?;
        let has_older = self
            .db
            .has_messages_before(workspace_id, channel_id, oldest_ts)
            .await
            .unwrap_or(false);
        has_older.then(|| format!("{LOCAL_ARCHIVE_CURSOR_PREFIX}{oldest_ts}"))
    }
}
