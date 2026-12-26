use std::collections::HashMap;
use std::future::Future;

use crate::error::{AppError, AppResult};
use crate::models::CachedUser;
use crate::providers::browser_session::BrowserSessionProvider;
use crate::session::recovery::is_recoverable_auth_error;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

impl BrowserSessionProvider {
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
