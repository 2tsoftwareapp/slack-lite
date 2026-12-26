use crate::error::AppResult;
use crate::models::{CachedUser, Conversation};
use crate::providers::browser_session::BrowserSessionProvider;

impl BrowserSessionProvider {
    pub(super) async fn mark_channel_read_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<()> {
        if let Some(ts) = self
            .db
            .get_conversation_latest_ts(workspace_id, channel_id)
            .await?
        {
            let _ = self
                .with_client(workspace_id, |client| {
                    let ts_inner = ts.clone();
                    async move { client.mark_conversation(channel_id, &ts_inner).await }
                })
                .await;
        }
        self.db
            .mark_conversation_read(workspace_id, channel_id)
            .await
    }

    pub(super) async fn leave_channel_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        is_dm: bool,
    ) -> AppResult<()> {
        self.with_client(workspace_id, |client| async move {
            client.leave_or_close_channel(channel_id, is_dm).await
        })
        .await?;
        self.db
            .mark_conversation_left(workspace_id, channel_id)
            .await
    }

    pub(super) async fn browse_channels_live(
        &self,
        workspace_id: &str,
    ) -> AppResult<Vec<Conversation>> {
        self.with_client(workspace_id, |client| async move {
            let users = self.ensure_users(workspace_id, &client, false).await?;
            client.browse_public_channels(workspace_id, &users).await
        })
        .await
    }

    pub(super) async fn join_channel_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Conversation> {
        let conv = self
            .with_client(workspace_id, |client| async move {
                let users = self.ensure_users(workspace_id, &client, false).await?;
                client.join_channel(workspace_id, channel_id, &users).await
            })
            .await?;
        self.db
            .upsert_conversations(std::slice::from_ref(&conv))
            .await?;
        Ok(conv)
    }

    pub(super) async fn list_workspace_users_live(
        &self,
        workspace_id: &str,
    ) -> AppResult<Vec<CachedUser>> {
        let map = self
            .with_client(workspace_id, |client| async move {
                self.ensure_users(workspace_id, &client, false).await
            })
            .await?;
        let mut users: Vec<CachedUser> = map.into_values().collect();
        users.sort_by(|a, b| {
            a.preferred_name()
                .to_lowercase()
                .cmp(&b.preferred_name().to_lowercase())
        });
        Ok(users)
    }

    pub(super) async fn open_dm_live(
        &self,
        workspace_id: &str,
        user_id: &str,
    ) -> AppResult<Conversation> {
        let conv = self
            .with_client(workspace_id, |client| async move {
                let users = self.ensure_users(workspace_id, &client, false).await?;
                client
                    .open_dm_conversation(workspace_id, user_id, &users)
                    .await
            })
            .await?;
        self.db
            .upsert_conversations(std::slice::from_ref(&conv))
            .await?;
        Ok(conv)
    }
}
