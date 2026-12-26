use sqlx::Row;
use unicode_normalization::UnicodeNormalization;

use crate::database::messages::row_to_message;
use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::{Message, MessageAttachment, MessageFile};

/// Bump when `build_search_text` changes so every cached row is re-indexed once.
const SEARCH_INDEX_VERSION: i64 = 2;
/// Trigram needs >= 3 characters; shorter words are matched with LIKE on the candidates.
const MIN_FTS_TOKEN_CHARS: usize = 3;

const FTS_SQL: &str = r#"
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
    search_text, content='messages', content_rowid='rowid', tokenize='trigram'
);
CREATE TRIGGER IF NOT EXISTS messages_fts_ai AFTER INSERT ON messages BEGIN
    INSERT INTO messages_fts(rowid, search_text) VALUES (new.rowid, COALESCE(new.search_text, ''));
END;
CREATE TRIGGER IF NOT EXISTS messages_fts_ad AFTER DELETE ON messages BEGIN
    INSERT INTO messages_fts(messages_fts, rowid, search_text)
    VALUES ('delete', old.rowid, COALESCE(old.search_text, ''));
END;
CREATE TRIGGER IF NOT EXISTS messages_fts_au AFTER UPDATE OF search_text ON messages BEGIN
    INSERT INTO messages_fts(messages_fts, rowid, search_text)
    VALUES ('delete', old.rowid, COALESCE(old.search_text, ''));
    INSERT INTO messages_fts(rowid, search_text) VALUES (new.rowid, COALESCE(new.search_text, ''));
END;
"#;

/// Slack query operators (`in:#chan`, `from:@user`, ...) only make sense for Slack's own
/// search engine, so they are ignored by the local search.
const SLACK_OPERATORS: [&str; 9] = [
    "in:", "from:", "to:", "before:", "after:", "on:", "during:", "has:", "is:",
];

/// Lowercases and strips diacritics so `Trương` matches `truong` (accent/case-insensitive).
pub fn normalize_for_search(input: &str) -> String {
    input
        .nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .flat_map(char::to_lowercase)
        .map(|c| if c == 'đ' { 'd' } else { c })
        .collect()
}

fn join_search_text(
    text: &str,
    user_name: &str,
    files: &[MessageFile],
    attachments: &[MessageAttachment],
) -> String {
    let mut parts: Vec<&str> = vec![text, user_name];
    for f in files {
        parts.push(&f.name);
        parts.extend(f.title.as_deref());
        parts.extend(f.text_preview.as_deref());
    }
    for a in attachments {
        parts.extend(a.title.as_deref());
        parts.extend(a.text.as_deref());
        parts.extend(a.fallback.as_deref());
        parts.extend(a.author_name.as_deref());
    }
    normalize_for_search(&parts.join(" "))
}

/// Text indexed for local search: body, author, file names/previews and link-unfurl text.
pub fn build_search_text(msg: &Message) -> String {
    join_search_text(
        &msg.text,
        msg.user_name.as_deref().unwrap_or(""),
        &msg.files,
        &msg.attachments,
    )
}

pub fn query_tokens(query: &str) -> Vec<String> {
    let mut tokens: Vec<String> = Vec::new();
    for raw in query.split_whitespace() {
        let lower = raw.to_lowercase();
        if SLACK_OPERATORS.iter().any(|op| lower.starts_with(op)) {
            continue;
        }
        let token = normalize_for_search(raw.trim_matches('"'));
        if !token.is_empty() && !tokens.contains(&token) {
            tokens.push(token);
        }
    }
    tokens
}

fn escape_like(token: &str) -> String {
    token
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

impl LocalDatabase {
    /// Searches the full local archive (including messages older than Slack's 90-day window).
    /// Every query word must match (AND), ignoring case and accents. Uses the FTS5 trigram
    /// index for words of 3+ characters and LIKE for shorter ones.
    pub async fn search_cached_messages(
        &self,
        workspace_id: &str,
        query: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let tokens = query_tokens(query);
        if tokens.is_empty() {
            return Ok(Vec::new());
        }

        let (indexed, like_tokens): (Vec<&String>, Vec<&String>) = if self.fts_enabled {
            tokens
                .iter()
                .partition(|t| t.chars().count() >= MIN_FTS_TOKEN_CHARS)
        } else {
            (Vec::new(), tokens.iter().collect())
        };

        let mut conditions = Vec::new();
        let mut next_param = 3;
        let fts_expr = (!indexed.is_empty()).then(|| {
            indexed
                .iter()
                .map(|t| format!("\"{}\"", t.replace('"', "")))
                .collect::<Vec<_>>()
                .join(" AND ")
        });
        if fts_expr.is_some() {
            conditions.push(format!(
                "rowid IN (SELECT rowid FROM messages_fts WHERE messages_fts MATCH ?{next_param})"
            ));
            next_param += 1;
        }
        for _ in &like_tokens {
            conditions.push(format!("search_text LIKE ?{next_param} ESCAPE '\\'"));
            next_param += 1;
        }

        let sql = format!(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND deleted = 0 AND {}
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?2
            "#,
            conditions.join(" AND ")
        );

        let mut q = sqlx::query(&sql).bind(workspace_id).bind(limit);
        if let Some(expr) = fts_expr {
            q = q.bind(expr);
        }
        for token in like_tokens {
            q = q.bind(format!("%{}%", escape_like(token)));
        }
        let rows = q.fetch_all(&self.pool).await?;
        Ok(rows.iter().map(row_to_message).collect())
    }

    /// Re-indexes cached rows when the index format changed, then creates/rebuilds the FTS5
    /// index. Returns whether FTS5 is available (search silently degrades to LIKE otherwise).
    pub(super) async fn migrate_search_index(&self) -> AppResult<bool> {
        let version: i64 = sqlx::query_scalar("PRAGMA user_version")
            .fetch_one(&self.pool)
            .await?;
        if version < SEARCH_INDEX_VERSION {
            sqlx::query("UPDATE messages SET search_text = NULL")
                .execute(&self.pool)
                .await?;
        }
        self.backfill_search_text().await?;

        if let Err(err) = sqlx::raw_sql(FTS_SQL).execute(&self.pool).await {
            tracing::warn!(error = %err, "FTS5 unavailable; using LIKE search fallback");
            return Ok(false);
        }
        if version < SEARCH_INDEX_VERSION {
            sqlx::query("INSERT INTO messages_fts(messages_fts) VALUES('rebuild')")
                .execute(&self.pool)
                .await?;
            sqlx::query(&format!("PRAGMA user_version = {SEARCH_INDEX_VERSION}"))
                .execute(&self.pool)
                .await?;
        }
        Ok(true)
    }

    /// Fills `search_text` for rows cached before the column/format existed.
    async fn backfill_search_text(&self) -> AppResult<()> {
        loop {
            let rows = sqlx::query(
                r#"
                SELECT workspace_id, channel_id, ts, text, user_name, files_json, attachments_json
                FROM messages WHERE search_text IS NULL LIMIT 500
                "#,
            )
            .fetch_all(&self.pool)
            .await?;
            if rows.is_empty() {
                return Ok(());
            }

            let mut tx = self.pool.begin().await?;
            for row in &rows {
                let files: Vec<MessageFile> = row
                    .get::<Option<String>, _>("files_json")
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_default();
                let attachments: Vec<MessageAttachment> = row
                    .get::<Option<String>, _>("attachments_json")
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_default();
                let text = join_search_text(
                    &row.get::<Option<String>, _>("text").unwrap_or_default(),
                    &row.get::<Option<String>, _>("user_name")
                        .unwrap_or_default(),
                    &files,
                    &attachments,
                );
                sqlx::query(
                    "UPDATE messages SET search_text = ?4 WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3",
                )
                .bind(row.get::<String, _>("workspace_id"))
                .bind(row.get::<String, _>("channel_id"))
                .bind(row.get::<String, _>("ts"))
                .bind(text)
                .execute(&mut *tx)
                .await?;
            }
            tx.commit().await?;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk(ts: &str, text: &str) -> Message {
        Message {
            workspace_id: "T1".into(),
            channel_id: "C1".into(),
            ts: ts.into(),
            user_id: None,
            user_name: Some("Bảo".into()),
            avatar_url: None,
            text: text.into(),
            thread_ts: None,
            reply_count: 0,
            edited_ts: None,
            deleted: false,
            reactions: vec![],
            files: vec![],
            attachments: vec![],
            created_at: 0,
        }
    }

    #[test]
    fn normalizes_vietnamese_case_and_accents() {
        assert_eq!(normalize_for_search("Trương ĐÌNH Quý"), "truong dinh quy");
    }

    #[test]
    fn tokenizes_and_skips_slack_operators() {
        assert_eq!(
            query_tokens("in:#general from:@bob Deploy \"Prod\" deploy"),
            vec!["deploy", "prod"]
        );
        assert!(query_tokens("   ").is_empty());
    }

    #[tokio::test]
    async fn fts_search_is_accent_insensitive_and_keeps_old_messages() {
        let db = LocalDatabase::connect_in_memory().await.unwrap();
        assert!(db.fts_enabled, "bundled SQLite must provide FTS5");
        db.upsert_messages(&[
            mk("1500000000.000100", "Họp triển khai 100% production"),
            mk("1750000000.000100", "deploy_prod done"),
        ])
        .await
        .unwrap();

        let hits = db
            .search_cached_messages("T1", "hop trien khai", 10)
            .await
            .unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(
            db.search_cached_messages("T1", "bao", 10)
                .await
                .unwrap()
                .len(),
            2
        );
        // Substring inside a word (trigram) and short words (LIKE path) both work.
        assert_eq!(
            db.search_cached_messages("T1", "ploy_p", 10)
                .await
                .unwrap()
                .len(),
            1
        );
        assert_eq!(
            db.search_cached_messages("T1", "hop tr", 10)
                .await
                .unwrap()
                .len(),
            1
        );
        assert_eq!(
            db.search_cached_messages("T1", "100%", 10)
                .await
                .unwrap()
                .len(),
            1
        );
        assert!(db
            .search_cached_messages("T1", "deploy%prod", 10)
            .await
            .unwrap()
            .is_empty());
        assert_eq!(
            db.search_cached_messages("T1", "deploy_prod", 10)
                .await
                .unwrap()
                .len(),
            1
        );
    }

    #[tokio::test]
    async fn index_follows_edits_deletes_and_file_text() {
        let db = LocalDatabase::connect_in_memory().await.unwrap();
        let mut msg = mk("1700000000.000100", "original wording");
        msg.files.push(MessageFile {
            id: "F1".into(),
            name: "report.pdf".into(),
            title: None,
            mimetype: None,
            filetype: None,
            size: None,
            url_private: None,
            thumb_url: None,
            text_preview: Some("Quarterly revenue forecast".into()),
        });
        db.upsert_messages(&[msg.clone()]).await.unwrap();
        // Text extracted from the attached file is searchable.
        assert_eq!(
            db.search_cached_messages("T1", "revenue forecast", 10)
                .await
                .unwrap()
                .len(),
            1
        );

        msg.text = "edited phrase".into();
        db.upsert_messages(&[msg]).await.unwrap();
        assert!(db
            .search_cached_messages("T1", "original", 10)
            .await
            .unwrap()
            .is_empty());
        assert_eq!(
            db.search_cached_messages("T1", "edited", 10)
                .await
                .unwrap()
                .len(),
            1
        );

        db.mark_message_deleted("T1", "C1", "1700000000.000100")
            .await
            .unwrap();
        assert!(db
            .search_cached_messages("T1", "edited", 10)
            .await
            .unwrap()
            .is_empty());
    }
}
