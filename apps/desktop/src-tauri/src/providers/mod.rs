pub mod browser_session;
mod browser_session_client;
mod browser_session_extras;
mod browser_session_mutations;
mod browser_session_queries;
mod browser_session_sidebar;
mod browser_session_sync;

use std::collections::HashMap;
use std::path::Path;

use async_trait::async_trait;

use crate::error::AppResult;
use crate::models::{
    CachedUser, ChannelBookmark, ChannelPin, Conversation, DownloadedFile, FilePreviewData,
    Message, MessagePage, ScheduledMessageResult, UploadedFileResult, UserDndInfo, Workspace,
};

/// Provider abstraction separating UI/storage from the authentication mechanism
/// (browser-session mode now; future official OAuth provider can implement the same trait).
#[async_trait]
pub trait SlackProvider: Send + Sync {
    fn mode(&self) -> &'static str;

    async fn get_workspaces(&self) -> AppResult<Vec<Workspace>>;

    async fn get_conversations(
        &self,
        workspace_id: &str,
        force_refresh: bool,
    ) -> AppResult<Vec<Conversation>>;

    async fn get_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        cursor: Option<String>,
        limit: u32,
        force_refresh: bool,
    ) -> AppResult<MessagePage>;

    async fn get_messages_around(
        &self,
        workspace_id: &str,
        channel_id: &str,
        target_ts: &str,
        limit: u32,
    ) -> AppResult<MessagePage>;

    async fn send_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        thread_ts: Option<String>,
        reply_broadcast: bool,
    ) -> AppResult<Message>;

    async fn edit_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        text: &str,
    ) -> AppResult<Message>;

    async fn delete_message(&self, workspace_id: &str, channel_id: &str, ts: &str)
        -> AppResult<()>;

    async fn add_reaction(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        name: &str,
    ) -> AppResult<()>;

    async fn get_thread(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
        cursor: Option<String>,
    ) -> AppResult<MessagePage>;

    async fn search_messages(&self, workspace_id: &str, query: &str) -> AppResult<Vec<Message>>;

    async fn download_file(
        &self,
        workspace_id: &str,
        file_url: &str,
        destination: &Path,
    ) -> AppResult<DownloadedFile>;

    async fn fetch_file_preview(
        &self,
        workspace_id: &str,
        file_url: &str,
    ) -> AppResult<FilePreviewData>;

    async fn set_channel_starred(
        &self,
        workspace_id: &str,
        channel_id: &str,
        starred: bool,
    ) -> AppResult<()>;

    async fn mark_channel_read(&self, workspace_id: &str, channel_id: &str) -> AppResult<()>;

    async fn leave_channel(
        &self,
        workspace_id: &str,
        channel_id: &str,
        is_dm: bool,
    ) -> AppResult<()>;

    async fn browse_channels(&self, workspace_id: &str) -> AppResult<Vec<Conversation>>;

    async fn join_channel(&self, workspace_id: &str, channel_id: &str) -> AppResult<Conversation>;

    async fn list_workspace_users(&self, workspace_id: &str) -> AppResult<Vec<CachedUser>>;

    async fn open_dm(&self, workspace_id: &str, user_id: &str) -> AppResult<Conversation>;

    async fn list_pins(&self, workspace_id: &str, channel_id: &str) -> AppResult<Vec<ChannelPin>>;

    async fn add_pin(&self, workspace_id: &str, channel_id: &str, ts: &str) -> AppResult<()>;

    async fn remove_pin(&self, workspace_id: &str, channel_id: &str, ts: &str) -> AppResult<()>;

    async fn list_bookmarks(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Vec<ChannelBookmark>>;

    async fn list_custom_emojis(&self, workspace_id: &str) -> AppResult<HashMap<String, String>>;

    async fn get_user_dnd(&self, workspace_id: &str, user_id: &str) -> AppResult<UserDndInfo>;

    async fn schedule_message(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
        post_at: i64,
        thread_ts: Option<String>,
    ) -> AppResult<ScheduledMessageResult>;

    async fn upload_file_bytes(
        &self,
        workspace_id: &str,
        channel_id: &str,
        file_name: &str,
        bytes: Vec<u8>,
        comment: Option<String>,
        thread_ts: Option<String>,
    ) -> AppResult<UploadedFileResult>;

    async fn set_channel_topic(
        &self,
        workspace_id: &str,
        channel_id: &str,
        topic: &str,
    ) -> AppResult<String>;

    async fn set_channel_purpose(
        &self,
        workspace_id: &str,
        channel_id: &str,
        purpose: &str,
    ) -> AppResult<String>;
}
