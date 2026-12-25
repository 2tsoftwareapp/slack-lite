use chrono::Utc;
use sqlx::{sqlite::SqliteRow, Row};

use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::Workspace;

fn row_to_workspace(row: &SqliteRow) -> Workspace {
    Workspace {
        id: row.get("id"),
        name: row.get("name"),
        domain: row.get("domain"),
        url: row.get("url"),
        icon_url: row.get("icon_url"),
        user_id: row.get("user_id"),
        user_name: row.get("user_name"),
        is_active: row.get::<i64, _>("is_active") != 0,
        source_browser: row.get("source_browser"),
        source_profile: row.get("source_profile"),
        cookie_expires_at: row.get("cookie_expires_at"),
    }
}

impl LocalDatabase {
    pub async fn upsert_workspaces(
        &self,
        workspaces: &[Workspace],
        active_id: Option<&str>,
    ) -> AppResult<()> {
        let now = Utc::now().timestamp();
        let mut tx = self.pool.begin().await?;

        if active_id.is_some() {
            sqlx::query("UPDATE workspaces SET is_active = 0")
                .execute(&mut *tx)
                .await?;
        }

        for ws in workspaces {
            let is_active = match active_id {
                Some(id) => ws.id == id,
                None => ws.is_active,
            };
            sqlx::query(
                r#"
                INSERT INTO workspaces (
                    id, name, domain, url, icon_url, user_id, user_name,
                    is_active, source_browser, source_profile, cookie_expires_at,
                    created_at, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    domain = COALESCE(excluded.domain, workspaces.domain),
                    url = COALESCE(excluded.url, workspaces.url),
                    icon_url = COALESCE(excluded.icon_url, workspaces.icon_url),
                    user_id = COALESCE(excluded.user_id, workspaces.user_id),
                    user_name = COALESCE(excluded.user_name, workspaces.user_name),
                    is_active = excluded.is_active,
                    source_browser = COALESCE(excluded.source_browser, workspaces.source_browser),
                    source_profile = COALESCE(excluded.source_profile, workspaces.source_profile),
                    cookie_expires_at = COALESCE(excluded.cookie_expires_at, workspaces.cookie_expires_at),
                    updated_at = excluded.updated_at
                "#,
            )
            .bind(&ws.id)
            .bind(&ws.name)
            .bind(&ws.domain)
            .bind(&ws.url)
            .bind(&ws.icon_url)
            .bind(&ws.user_id)
            .bind(&ws.user_name)
            .bind(if is_active { 1 } else { 0 })
            .bind(&ws.source_browser)
            .bind(&ws.source_profile)
            .bind(ws.cookie_expires_at)
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(())
    }

    pub async fn list_workspaces(&self) -> AppResult<Vec<Workspace>> {
        let rows = sqlx::query(
            r#"
            SELECT id, name, domain, url, icon_url, user_id, user_name,
                   is_active, source_browser, source_profile, cookie_expires_at
            FROM workspaces
            ORDER BY created_at ASC, name COLLATE NOCASE ASC, id ASC
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.iter().map(row_to_workspace).collect())
    }

    pub async fn get_workspace(&self, workspace_id: &str) -> AppResult<Option<Workspace>> {
        let row = sqlx::query(
            r#"
            SELECT id, name, domain, url, icon_url, user_id, user_name,
                   is_active, source_browser, source_profile, cookie_expires_at
            FROM workspaces WHERE id = ?1
            "#,
        )
        .bind(workspace_id)
        .fetch_optional(&self.pool)
        .await?;

        Ok(row.as_ref().map(row_to_workspace))
    }

    pub async fn set_active_workspace(&self, workspace_id: &str) -> AppResult<Workspace> {
        let existing = self
            .get_workspace(workspace_id)
            .await?
            .ok_or_else(|| AppError::WorkspaceNotFound(workspace_id.to_string()))?;

        let mut tx = self.pool.begin().await?;
        sqlx::query("UPDATE workspaces SET is_active = 0")
            .execute(&mut *tx)
            .await?;
        sqlx::query("UPDATE workspaces SET is_active = 1, updated_at = ?2 WHERE id = ?1")
            .bind(workspace_id)
            .bind(Utc::now().timestamp())
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;

        Ok(Workspace {
            is_active: true,
            ..existing
        })
    }
}
