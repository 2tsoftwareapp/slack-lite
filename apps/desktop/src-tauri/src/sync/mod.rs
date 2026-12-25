//! Incremental synchronization coordinator (Phase 8 extends this with permitted realtime sync).

use crate::database::LocalDatabase;
use crate::error::AppResult;

pub async fn record_channel_cursor(
    db: &LocalDatabase,
    workspace_id: &str,
    channel_id: &str,
    cursor: Option<&str>,
) -> AppResult<()> {
    db.set_sync_cursor(workspace_id, channel_id, cursor).await
}
