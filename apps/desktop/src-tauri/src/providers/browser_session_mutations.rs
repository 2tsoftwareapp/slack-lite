use crate::error::AppResult;
use crate::models::Message;
use crate::providers::browser_session::BrowserSessionProvider;

impl BrowserSessionProvider {
    pub(super) async fn send_message_live(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        thread_ts: Option<String>,
        reply_broadcast: bool,
    ) -> AppResult<Message> {
        let msg = self
            .with_client(workspace_id, |client| {
                let thread = thread_ts.clone();
                async move {
                    let users = self.ensure_users(workspace_id, &client, false).await?;
                    client
                        .post_message(
                            workspace_id,
                            channel_id,
                            text,
                            thread.as_deref(),
                            reply_broadcast,
                            &users,
                        )
                        .await
                }
            })
            .await?;
        self.db.upsert_messages(std::slice::from_ref(&msg)).await?;
        let _ = self
            .db
            .touch_conversation_latest_ts(workspace_id, channel_id, &msg.ts)
            .await;
        if let Some(parent_ts) = thread_ts.as_deref() {
            let _ = self
                .db
                .increment_parent_reply_count(workspace_id, channel_id, parent_ts)
                .await;
        }
        Ok(msg)
    }

    pub(super) async fn edit_message_live(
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
        if let Some(preserved) = self
            .db
            .update_message_text(
                workspace_id,
                channel_id,
                ts,
                &msg.text,
                msg.edited_ts.as_deref(),
            )
            .await?
        {
            return Ok(preserved);
        }
        self.db.upsert_messages(std::slice::from_ref(&msg)).await?;
        Ok(msg)
    }

    pub(super) async fn delete_message_live(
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
}
