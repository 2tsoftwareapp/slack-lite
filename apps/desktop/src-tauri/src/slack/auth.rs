use serde_json::Value;

use crate::error::{AppError, AppResult};
use crate::slack::client::SlackApiClient;

#[derive(Debug, Clone)]
pub struct AuthTestInfo {
    pub team_id: String,
    pub team: Option<String>,
    pub url: Option<String>,
    pub user_id: Option<String>,
    pub user: Option<String>,
}

impl SlackApiClient {
    pub async fn auth_test(&self) -> AppResult<AuthTestInfo> {
        let data = self.call("auth.test", &[]).await?;
        let team_id = data
            .get("team_id")
            .and_then(Value::as_str)
            .ok_or_else(|| AppError::SlackApi {
                method: "auth.test".into(),
                code: "missing_team_id".into(),
                hint: None,
            })?
            .to_string();

        Ok(AuthTestInfo {
            team_id,
            team: data.get("team").and_then(Value::as_str).map(str::to_string),
            url: data.get("url").and_then(Value::as_str).map(str::to_string),
            user_id: data
                .get("user_id")
                .and_then(Value::as_str)
                .map(str::to_string),
            user: data.get("user").and_then(Value::as_str).map(str::to_string),
        })
    }

    pub async fn team_icon_url(&self, team_id: &str) -> Option<String> {
        let data = self
            .call("team.info", &[("team", team_id.to_string())])
            .await
            .ok()?;
        let icon = data.pointer("/team/icon")?;
        for key in ["image_132", "image_102", "image_88", "image_68", "image_44"] {
            if let Some(url) = icon.get(key).and_then(Value::as_str) {
                if !url.trim().is_empty() {
                    return Some(url.to_string());
                }
            }
        }
        None
    }
}
