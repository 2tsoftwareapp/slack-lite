use serde_json::Value;

use crate::error::AppResult;
use crate::models::CachedUser;
use crate::slack::client::SlackApiClient;

impl SlackApiClient {
    pub async fn list_users(&self, workspace_id: &str) -> AppResult<Vec<CachedUser>> {
        let mut users = Vec::new();
        let mut cursor = String::new();
        let mut pages = 0;

        loop {
            let mut params = vec![("limit", "200".to_string())];
            if !cursor.is_empty() {
                params.push(("cursor", cursor.clone()));
            }
            let data = self.call("users.list", &params).await?;
            if let Some(members) = data.get("members").and_then(Value::as_array) {
                for m in members {
                    let Some(id) = m.get("id").and_then(Value::as_str) else {
                        continue;
                    };
                    let profile = m.get("profile");
                    users.push(CachedUser {
                        workspace_id: workspace_id.to_string(),
                        id: id.to_string(),
                        username: m.get("name").and_then(Value::as_str).map(str::to_string),
                        display_name: profile
                            .and_then(|p| p.get("display_name"))
                            .and_then(Value::as_str)
                            .filter(|s| !s.trim().is_empty())
                            .map(str::to_string),
                        real_name: profile
                            .and_then(|p| p.get("real_name"))
                            .and_then(Value::as_str)
                            .or_else(|| m.get("real_name").and_then(Value::as_str))
                            .filter(|s| !s.trim().is_empty())
                            .map(str::to_string),
                        avatar_url: profile
                            .and_then(|p| p.get("image_72").or_else(|| p.get("image_48")))
                            .and_then(Value::as_str)
                            .map(str::to_string),
                        is_bot: m.get("is_bot").and_then(Value::as_bool).unwrap_or(false),
                    });
                }
            }

            let next = data
                .pointer("/response_metadata/next_cursor")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();
            pages += 1;
            if next.is_empty() || pages >= 5 {
                break;
            }
            cursor = next;
        }

        Ok(users)
    }
}
