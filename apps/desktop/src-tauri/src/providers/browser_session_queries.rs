use crate::error::AppResult;
use crate::models::{Message, MessagePage};
use crate::providers::browser_session::BrowserSessionProvider;
use crate::providers::browser_session_sync::is_offline_error;

impl BrowserSessionProvider {
    /// Fetches live thread replies from Slack `conversations.replies`, caches them in SQLite,
    /// and returns the merged thread (preserving replies older than Slack's 90-day limit).
    pub(super) async fn sync_thread(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
        cursor: Option<String>,
    ) -> AppResult<MessagePage> {
        let is_first_page = cursor.is_none();
        let cursor_ref = cursor.clone();
        let page_result = self
            .with_client(workspace_id, |client| {
                let cursor_inner = cursor_ref.clone();
                async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    client
                        .conversations_replies(
                            workspace_id,
                            channel_id,
                            thread_ts,
                            cursor_inner.as_deref(),
                            &users,
                        )
                        .await
                }
            })
            .await;

        let page = match page_result {
            Ok(page) => page,
            Err(err) if is_first_page && is_offline_error(&err) => {
                let cached = self
                    .db
                    .list_thread_messages(workspace_id, channel_id, thread_ts)
                    .await?;
                if !cached.is_empty() {
                    return Ok(MessagePage {
                        messages: cached,
                        next_cursor: None,
                        has_more: false,
                        has_newer: false,
                        from_cache: true,
                    });
                }
                return Err(err);
            }
            Err(err) => return Err(err),
        };

        self.db.upsert_messages(&page.messages).await?;
        let merged = if is_first_page {
            self.db
                .list_thread_messages(workspace_id, channel_id, thread_ts)
                .await
                .unwrap_or(page.messages)
        } else {
            page.messages
        };

        if merged.len() > 1 {
            let reply_count = (merged.len() - 1) as i64;
            let _ = self
                .db
                .update_parent_reply_count(workspace_id, channel_id, thread_ts, reply_count)
                .await;
        }
        Ok(MessagePage {
            messages: merged,
            next_cursor: page.next_cursor,
            has_more: page.has_more,
            has_newer: false,
            from_cache: false,
        })
    }

    /// Loads a window of messages centered directly around `target_ts` so jumping from search
    /// lands on the target immediately (no 20-page scroll loop). Uses local SQLite archive first
    /// and hydrates from Slack `conversations.history` if the target isn't cached locally yet.
    pub(super) async fn sync_messages_around(
        &self,
        workspace_id: &str,
        channel_id: &str,
        target_ts: &str,
        limit: u32,
    ) -> AppResult<MessagePage> {
        let half = (limit.clamp(10, 120) / 2) as i64;
        let mut window = self
            .db
            .list_messages_around(workspace_id, channel_id, target_ts, half, half)
            .await?;

        let has_target = window.iter().any(|m| m.ts == target_ts);
        let mut from_cache = true;

        if !has_target || window.len() < 5 {
            let live = self
                .with_client(workspace_id, |client| async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    client
                        .conversations_history_around(
                            workspace_id,
                            channel_id,
                            target_ts,
                            half as u32,
                            &users,
                        )
                        .await
                })
                .await;

            if let Ok(fetched) = live {
                if !fetched.is_empty() {
                    let _ = self.db.upsert_messages(&fetched).await;
                    window = self
                        .db
                        .list_messages_around(workspace_id, channel_id, target_ts, half, half)
                        .await?;
                    from_cache = false;
                }
            }
        }

        let oldest_ts = window.first().map(|m| m.ts.clone());
        let newest_ts = window.last().map(|m| m.ts.clone());
        let next_cursor = match oldest_ts {
            Some(ts)
                if self
                    .db
                    .has_messages_before(workspace_id, channel_id, &ts)
                    .await
                    .unwrap_or(false) =>
            {
                Some(format!("local:{ts}"))
            }
            _ => None,
        };
        let has_newer = match newest_ts {
            Some(ts) => self
                .db
                .has_messages_after(workspace_id, channel_id, &ts)
                .await
                .unwrap_or(false),
            None => false,
        };

        Ok(MessagePage {
            messages: window,
            has_more: next_cursor.is_some(),
            has_newer,
            next_cursor,
            from_cache,
        })
    }

    /// Searches live Slack `search.messages` and archives every match into SQLite so it stays
    /// searchable locally after Slack's 90-day window. Offline falls back to the local archive.
    /// (The UI runs the local search separately and merges both result sets.)
    pub(super) async fn sync_search(
        &self,
        workspace_id: &str,
        query: &str,
    ) -> AppResult<Vec<Message>> {
        let live_result = self
            .with_client(workspace_id, |client| async move {
                let users = self.ensure_users(workspace_id, &client, false).await?;
                client.search_messages(workspace_id, query, &users).await
            })
            .await;

        match live_result {
            Ok(results) => {
                self.db.upsert_messages(&results).await?;
                Ok(results)
            }
            Err(err) if is_offline_error(&err) => {
                self.db.search_cached_messages(workspace_id, query, 100).await
            }
            Err(err) => Err(err),
        }
    }

    /// Stars or unstars a conversation directly on Slack and persists the synced section in SQLite.
    pub(super) async fn sync_star_channel(
        &self,
        workspace_id: &str,
        channel_id: &str,
        starred: bool,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.set_channel_starred(channel_id, starred).await
        })
        .await?;

        let next_section = if starred { Some("Starred") } else { None };
        self.db
            .set_conversation_section(workspace_id, channel_id, next_section)
            .await?;
        Ok(())
    }
}
