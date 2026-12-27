use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SidebarSectionInfo {
    pub id: String,
    pub name: String,
    pub section_type: String,
    pub channel_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackConnectInvite {
    pub id: String,
    pub channel_id: Option<String>,
    pub channel_name: String,
    pub direction: String,
    pub status: String,
    pub inviting_team_name: Option<String>,
    pub inviting_user_name: Option<String>,
    pub recipient_email: Option<String>,
    pub date_created: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserGroup {
    pub id: String,
    pub name: String,
    pub handle: String,
    pub description: Option<String>,
    pub user_count: i64,
    pub user_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomEmojiEntry {
    pub name: String,
    pub url: String,
    pub alias_for: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfileField {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfileDetails {
    pub id: String,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub real_name: Option<String>,
    pub title: Option<String>,
    pub pronouns: Option<String>,
    pub status_text: Option<String>,
    pub status_emoji: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub tz: Option<String>,
    pub tz_label: Option<String>,
    pub tz_offset: Option<i64>,
    pub avatar_url: Option<String>,
    pub is_bot: bool,
    pub is_admin: bool,
    pub custom_fields: Vec<UserProfileField>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserDndInfo {
    pub dnd_enabled: bool,
    pub snooze_enabled: bool,
    pub snooze_endtime: Option<i64>,
    pub next_dnd_start_ts: Option<i64>,
    pub next_dnd_end_ts: Option<i64>,
}
