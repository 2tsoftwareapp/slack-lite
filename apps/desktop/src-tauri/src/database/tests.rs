use super::*;
use crate::models::{Message, Workspace};

#[tokio::test]
async fn workspaces_and_messages_roundtrip_and_cleanup() {
    let db = LocalDatabase::connect_in_memory().await.unwrap();
    let ws = Workspace {
        id: "T123".into(),
        name: "Acme".into(),
        domain: Some("acme".into()),
        url: Some("https://acme.slack.com/".into()),
        icon_url: None,
        user_id: Some("U1".into()),
        user_name: Some("alice".into()),
        is_active: true,
        source_browser: Some("chrome".into()),
        source_profile: Some("Default".into()),
        cookie_expires_at: None,
    };
    db.upsert_workspaces(&[ws], Some("T123")).await.unwrap();
    assert_eq!(db.list_workspaces().await.unwrap().len(), 1);

    let msg = Message {
        workspace_id: "T123".into(),
        channel_id: "C1".into(),
        ts: "1700000000.000100".into(),
        user_id: Some("U1".into()),
        user_name: Some("alice".into()),
        avatar_url: None,
        text: "Hello SlackLite".into(),
        thread_ts: None,
        reply_count: 0,
        latest_reply_ts: None,
        reply_users: vec![],
        edited_ts: None,
        deleted: false,
        reactions: vec![],
        files: vec![],
        attachments: vec![],
        block_actions: vec![],
        created_at: 1700000000,
    };
    db.upsert_messages(&[msg]).await.unwrap();
    let loaded = db.list_messages("T123", "C1", 50).await.unwrap();
    assert_eq!(loaded.len(), 1);
    assert_eq!(loaded[0].text, "Hello SlackLite");

    db.delete_workspace_data("T123").await.unwrap();
    assert!(db.list_workspaces().await.unwrap().is_empty());
    assert!(db.list_messages("T123", "C1", 50).await.unwrap().is_empty());
}

#[tokio::test]
async fn connects_to_on_disk_sqlite_file_with_low_ram_pragmas() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("test.db");
    let db = LocalDatabase::connect(&path).await.unwrap();
    assert!(db.list_workspaces().await.unwrap().is_empty());
}

#[tokio::test]
async fn switching_active_workspace_keeps_stable_order() {
    let db = LocalDatabase::connect_in_memory().await.unwrap();
    let make_ws = |id: &str, name: &str| Workspace {
        id: id.into(),
        name: name.into(),
        domain: None,
        url: None,
        icon_url: None,
        user_id: None,
        user_name: None,
        is_active: false,
        source_browser: None,
        source_profile: None,
        cookie_expires_at: None,
    };
    db.upsert_workspaces(&[make_ws("T1", "Alpha"), make_ws("T2", "Beta")], Some("T1"))
        .await
        .unwrap();
    db.set_active_workspace("T2").await.unwrap();

    let ordered: Vec<String> = db
        .list_workspaces()
        .await
        .unwrap()
        .into_iter()
        .map(|w| w.id)
        .collect();
    assert_eq!(ordered, vec!["T1", "T2"]);
}

#[tokio::test]
async fn archive_pagination_preserves_messages_beyond_90_day_window() {
    let db = LocalDatabase::connect_in_memory().await.unwrap();
    let make_msg = |ts: &str, text: &str, created_at: i64| Message {
        workspace_id: "T1".into(),
        channel_id: "C1".into(),
        ts: ts.into(),
        user_id: Some("U1".into()),
        user_name: Some("alice".into()),
        avatar_url: None,
        text: text.into(),
        thread_ts: None,
        reply_count: 0,
        latest_reply_ts: None,
        reply_users: vec![],
        edited_ts: None,
        deleted: false,
        reactions: vec![],
        files: vec![],
        attachments: vec![],
        block_actions: vec![],
        created_at,
    };

    // 120-day-old archived message + recent message
    let old = make_msg("1600000000.000100", "old-archived-msg", 1600000000);
    let mid = make_msg("1700000000.000100", "mid-msg", 1700000000);
    let fresh = make_msg("1750000000.000100", "fresh-live-msg", 1750000000);
    db.upsert_messages(&[old, mid]).await.unwrap();

    // Syncing only fresh live message must NOT erase older archived messages.
    db.upsert_messages(&[fresh]).await.unwrap();
    let latest_page = db.list_messages("T1", "C1", 2).await.unwrap();
    assert_eq!(
        latest_page
            .iter()
            .map(|m| m.text.as_str())
            .collect::<Vec<_>>(),
        vec!["mid-msg", "fresh-live-msg"]
    );

    let oldest_in_page = latest_page.first().unwrap().ts.as_str();
    assert!(db
        .has_messages_before("T1", "C1", oldest_in_page)
        .await
        .unwrap());

    let archived_page = db
        .list_messages_before("T1", "C1", oldest_in_page, 10)
        .await
        .unwrap();
    assert_eq!(archived_page.len(), 1);
    assert_eq!(archived_page[0].text, "old-archived-msg");

    // Centered window around `mid` should include `old`, `mid`, `fresh` in order.
    let around = db
        .list_messages_around("T1", "C1", "1700000000.000100", 5, 5)
        .await
        .unwrap();
    assert_eq!(
        around.iter().map(|m| m.text.as_str()).collect::<Vec<_>>(),
        vec!["old-archived-msg", "mid-msg", "fresh-live-msg"]
    );
    assert!(db
        .has_messages_after("T1", "C1", "1700000000.000100")
        .await
        .unwrap());
}
