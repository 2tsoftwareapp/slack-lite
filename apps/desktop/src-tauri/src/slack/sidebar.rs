use std::collections::HashMap;

use serde_json::{json, Value};

use crate::error::AppResult;
use crate::slack::client::SlackApiClient;

#[derive(Debug, Default, Clone)]
pub struct ChannelActivity {
    pub last_message_ts: Option<String>,
    pub has_unreads: bool,
    pub mention_count: i64,
}

#[derive(Debug, Clone)]
pub struct ChannelSectionPlacement {
    pub section_name: Option<String>,
    pub sort_order: i64,
}

#[derive(Debug, Default)]
pub struct SidebarMetadata {
    pub activity: HashMap<String, ChannelActivity>,
    pub placements: HashMap<String, ChannelSectionPlacement>,
}

impl SlackApiClient {
    /// Fetches real Slack sidebar activity (`client.counts`) and custom section ordering
    /// (`users.channelSections.list`). Best-effort: returns partial data if an endpoint
    /// is unavailable on a given workspace.
    pub async fn fetch_sidebar_metadata(&self) -> SidebarMetadata {
        let mut meta = SidebarMetadata::default();

        if let Ok(counts) = self.call("client.counts", &[]).await {
            parse_counts_group(&counts, "channels", &mut meta.activity);
            parse_counts_group(&counts, "mpims", &mut meta.activity);
            parse_counts_group(&counts, "ims", &mut meta.activity);
        }

        if let Ok(sections) = self.call("users.channelSections.list", &[]).await {
            parse_channel_sections(&sections, &mut meta.placements);
        }

        meta
    }

    /// Stars or unstars a conversation directly on Slack using sidebar sections
    /// (`users.channelSections.channels.bulkUpdate`) with fallback to `stars.add`/`stars.remove`.
    pub async fn set_channel_starred(&self, channel_id: &str, starred: bool) -> AppResult<()> {
        if let Ok(sections) = self.call("users.channelSections.list", &[]).await {
            if let Some(stars_section_id) = find_stars_section_id(&sections) {
                let payload = json!([{
                    "channel_section_id": stars_section_id,
                    "channel_ids": [channel_id],
                }])
                .to_string();
                let key = if starred { "insert" } else { "remove" };
                if self
                    .call(
                        "users.channelSections.channels.bulkUpdate",
                        &[(key, payload)],
                    )
                    .await
                    .is_ok()
                {
                    return Ok(());
                }
            }
        }

        let method = if starred { "stars.add" } else { "stars.remove" };
        let _ = self
            .call(method, &[("channel", channel_id.to_string())])
            .await?;
        Ok(())
    }
}

fn find_stars_section_id(data: &Value) -> Option<String> {
    data.get("channel_sections")?
        .as_array()?
        .iter()
        .find(|s| s.get("type").and_then(Value::as_str) == Some("stars"))
        .and_then(|s| s.get("channel_section_id").and_then(Value::as_str))
        .map(str::to_string)
}

fn parse_counts_group(data: &Value, key: &str, out: &mut HashMap<String, ChannelActivity>) {
    let Some(items) = data.get(key).and_then(Value::as_array) else {
        return;
    };

    for item in items {
        let Some(id) = item.get("id").and_then(Value::as_str) else {
            continue;
        };

        let last_message_ts = item
            .get("latest")
            .and_then(Value::as_str)
            .filter(|s| !s.trim().is_empty())
            .or_else(|| {
                item.get("updated")
                    .and_then(Value::as_str)
                    .filter(|s| !s.trim().is_empty())
            })
            .map(str::to_string);

        let mention_count = item
            .get("mention_count")
            .and_then(Value::as_i64)
            .or_else(|| item.get("dm_count").and_then(Value::as_i64))
            .unwrap_or(0);

        let has_unreads = item
            .get("has_unreads")
            .and_then(Value::as_bool)
            .unwrap_or(mention_count > 0);

        out.insert(
            id.to_string(),
            ChannelActivity {
                last_message_ts,
                has_unreads,
                mention_count,
            },
        );
    }
}

fn parse_channel_sections(data: &Value, out: &mut HashMap<String, ChannelSectionPlacement>) {
    let Some(sections) = data.get("channel_sections").and_then(Value::as_array) else {
        return;
    };

    let mut global_index: i64 = 0;
    for section in sections {
        let section_type = section
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("standard");
        let raw_name = section
            .get("name")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty());

        let section_name = match section_type {
            "stars" => Some("Starred".to_string()),
            "standard" => raw_name.map(str::to_string),
            // Built-in default buckets (channels / direct_messages / bots) stay in default UI sections.
            _ => None,
        };

        let channel_ids = section
            .pointer("/channel_ids_page/channel_ids")
            .and_then(Value::as_array)
            .or_else(|| section.get("channel_ids").and_then(Value::as_array));

        if let Some(ids) = channel_ids {
            for id_val in ids {
                if let Some(id) = id_val.as_str() {
                    out.entry(id.to_string())
                        .or_insert_with(|| ChannelSectionPlacement {
                            section_name: section_name.clone(),
                            sort_order: global_index,
                        });
                    global_index += 1;
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_client_counts_and_channel_sections() {
        let counts = json!({
            "ok": true,
            "ims": [
                { "id": "D1", "latest": "1735140000.000100", "dm_count": 2, "has_unreads": true },
                { "id": "D2", "updated": "1735130000.000100", "has_unreads": false }
            ],
            "channels": [
                { "id": "C1", "latest": "1735145000.000200", "mention_count": 1, "has_unreads": true }
            ]
        });
        let mut activity = HashMap::new();
        parse_counts_group(&counts, "ims", &mut activity);
        parse_counts_group(&counts, "channels", &mut activity);

        assert_eq!(
            activity
                .get("D1")
                .and_then(|a| a.last_message_ts.as_deref()),
            Some("1735140000.000100")
        );
        assert_eq!(activity.get("D1").map(|a| a.mention_count), Some(2));
        assert_eq!(activity.get("C1").map(|a| a.has_unreads), Some(true));

        let sections = json!({
            "ok": true,
            "channel_sections": [
                { "type": "stars", "name": "Starred", "channel_ids_page": { "channel_ids": ["C1"] } },
                { "type": "standard", "name": "Project PaaS", "channel_ids_page": { "channel_ids": ["C2", "C3"] } }
            ]
        });
        let mut placements = HashMap::new();
        parse_channel_sections(&sections, &mut placements);
        assert_eq!(
            placements.get("C1").and_then(|p| p.section_name.as_deref()),
            Some("Starred")
        );
        assert_eq!(
            placements.get("C2").and_then(|p| p.section_name.as_deref()),
            Some("Project PaaS")
        );
        assert_eq!(placements.get("C2").map(|p| p.sort_order), Some(1));
        assert_eq!(placements.get("C3").map(|p| p.sort_order), Some(2));
    }
}
