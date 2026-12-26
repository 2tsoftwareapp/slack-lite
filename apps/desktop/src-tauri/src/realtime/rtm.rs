use std::sync::{Arc, Mutex};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Emitter};
use tokio::sync::mpsc;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::HeaderValue;
use tokio_tungstenite::tungstenite::Message as WsMessage;
use tracing::{info, warn};
use url::Url;

use crate::error::{AppError, AppResult};
use crate::realtime::events::{parse_rtm_frame, RealtimeEvent, RealtimeStatus};
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};
use crate::slack::files::is_slack_host_url;

pub const REALTIME_EVENT_NAME: &str = "slack:rtm";
const PING_INTERVAL_SECS: u64 = 25;
const MAX_BACKOFF_SECS: u64 = 30;

struct ActiveConnection {
    workspace_id: String,
    connected: bool,
    tx: mpsc::UnboundedSender<String>,
    task: JoinHandle<()>,
}

#[derive(Clone, Default)]
pub struct RealtimeManager {
    inner: Arc<Mutex<Option<ActiveConnection>>>,
}

impl RealtimeManager {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn status(&self) -> RealtimeStatus {
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        match guard.as_ref() {
            Some(conn) => RealtimeStatus {
                connected: conn.connected,
                workspace_id: Some(conn.workspace_id.clone()),
            },
            None => RealtimeStatus {
                connected: false,
                workspace_id: None,
            },
        }
    }

    pub fn stop(&self) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(prev) = guard.take() {
            prev.task.abort();
        }
    }

    pub fn start(&self, workspace_id: String, app: AppHandle, cred_store: CredentialStore) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(prev) = guard.as_ref() {
            if prev.workspace_id == workspace_id && prev.connected {
                return;
            }
        }
        if let Some(prev) = guard.take() {
            prev.task.abort();
        }

        let (tx, rx) = mpsc::unbounded_channel::<String>();
        let inner = self.inner.clone();
        let ws_id_for_task = workspace_id.clone();
        let task = tauri::async_runtime::spawn(async move {
            run_rtm_loop(ws_id_for_task, app, cred_store, inner, rx).await;
        });

        *guard = Some(ActiveConnection {
            workspace_id,
            connected: false,
            tx,
            task,
        });
    }

    pub fn subscribe_presence(&self, user_ids: Vec<String>) {
        if user_ids.is_empty() {
            return;
        }
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(conn) = guard.as_ref() {
            let ids: Vec<String> = user_ids.into_iter().take(100).collect();
            let payload = json!({ "type": "presence_sub", "ids": ids }).to_string();
            let _ = conn.tx.send(payload);
        }
    }
}

fn set_connected(inner: &Arc<Mutex<Option<ActiveConnection>>>, workspace_id: &str, value: bool) {
    let mut guard = inner.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(conn) = guard.as_mut() {
        if conn.workspace_id == workspace_id {
            conn.connected = value;
        }
    }
}

async fn fetch_rtm_wss_url(
    workspace_id: &str,
    cred_store: &CredentialStore,
) -> AppResult<(String, String)> {
    let creds = cred_store
        .load()?
        .ok_or_else(|| AppError::SessionExpired("missing_credentials".into()))?;
    let token = creds
        .token_for(workspace_id)
        .ok_or_else(|| AppError::SessionExpired("missing_workspace_token".into()))?
        .to_string();
    let cookie_header = creds.cookie_header_for(workspace_id);
    let client = SlackApiClient::new(token, cookie_header.clone(), creds.user_agent.clone())?;
    let resp = client.call("rtm.connect", &[]).await?;
    let raw_url = resp
        .get("url")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::SlackApi {
            method: "rtm.connect".into(),
            code: "missing_url".into(),
            hint: None,
        })?;

    let parsed = Url::parse(raw_url).map_err(|e| AppError::SlackApi {
        method: "rtm.connect".into(),
        code: format!("invalid_url: {e}"),
        hint: None,
    })?;
    if parsed.scheme() != "wss" || !is_slack_host_url(&parsed) {
        return Err(AppError::SlackApi {
            method: "rtm.connect".into(),
            code: "untrusted_ws_host".into(),
            hint: None,
        });
    }

    Ok((raw_url.to_string(), cookie_header))
}

async fn run_rtm_loop(
    workspace_id: String,
    app: AppHandle,
    cred_store: CredentialStore,
    inner: Arc<Mutex<Option<ActiveConnection>>>,
    mut rx: mpsc::UnboundedReceiver<String>,
) {
    let mut backoff_secs: u64 = 2;

    loop {
        match connect_and_stream(&workspace_id, &app, &cred_store, &inner, &mut rx).await {
            Ok(()) => {
                backoff_secs = 2;
            }
            Err(err) => {
                warn!("RTM WebSocket disconnected for {workspace_id}: {err}");
                let _ = app.emit(
                    REALTIME_EVENT_NAME,
                    RealtimeEvent::Disconnected {
                        workspace_id: workspace_id.clone(),
                        reason: Some(err.to_string()),
                    },
                );
                if matches!(
                    err,
                    AppError::SessionExpired(_) | AppError::DbscCookieInvalid
                ) {
                    set_connected(&inner, &workspace_id, false);
                    return;
                }
            }
        }
        set_connected(&inner, &workspace_id, false);
        tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
        backoff_secs = (backoff_secs * 2).min(MAX_BACKOFF_SECS);
    }
}

async fn connect_and_stream(
    workspace_id: &str,
    app: &AppHandle,
    cred_store: &CredentialStore,
    inner: &Arc<Mutex<Option<ActiveConnection>>>,
    rx: &mut mpsc::UnboundedReceiver<String>,
) -> AppResult<()> {
    let (wss_url, cookie_header) = fetch_rtm_wss_url(workspace_id, cred_store).await?;

    let mut req = wss_url
        .into_client_request()
        .map_err(|e| AppError::Network(format!("Failed to build WS request: {e}")))?;
    let headers = req.headers_mut();
    headers.insert(
        "Cookie",
        HeaderValue::from_str(&cookie_header)
            .map_err(|e| AppError::Network(format!("Invalid Cookie header: {e}")))?,
    );
    headers.insert("Origin", HeaderValue::from_static("https://app.slack.com"));
    headers.insert("User-Agent", HeaderValue::from_static(DEFAULT_USER_AGENT));

    let (ws_stream, _) = tokio_tungstenite::connect_async(req)
        .await
        .map_err(|e| AppError::Network(format!("WebSocket connect failed: {e}")))?;

    info!("RTM WebSocket connected for workspace {workspace_id}");
    set_connected(inner, workspace_id, true);
    let _ = app.emit(
        REALTIME_EVENT_NAME,
        RealtimeEvent::Connected {
            workspace_id: workspace_id.to_string(),
        },
    );

    let (mut sink, mut stream) = ws_stream.split();
    let mut ping_interval = tokio::time::interval(Duration::from_secs(PING_INTERVAL_SECS));
    ping_interval.tick().await;
    let mut ping_id: u64 = 1;

    loop {
        tokio::select! {
            Some(outgoing) = rx.recv() => {
                let _ = sink.send(WsMessage::Text(outgoing.into())).await;
            }
            _ = ping_interval.tick() => {
                let payload = json!({ "id": ping_id, "type": "ping" }).to_string();
                ping_id += 1;
                sink.send(WsMessage::Text(payload.into()))
                    .await
                    .map_err(|e| AppError::Network(format!("RTM ping failed: {e}")))?;
            }
            frame = stream.next() => {
                match frame {
                    Some(Ok(WsMessage::Text(text))) => {
                        if let Some(event) = parse_rtm_frame(workspace_id, text.as_str()) {
                            let _ = app.emit(REALTIME_EVENT_NAME, event);
                        }
                    }
                    Some(Ok(WsMessage::Ping(data))) => {
                        let _ = sink.send(WsMessage::Pong(data)).await;
                    }
                    Some(Ok(WsMessage::Close(_))) | None => {
                        return Ok(());
                    }
                    Some(Err(e)) => {
                        return Err(AppError::Network(format!("RTM stream error: {e}")));
                    }
                    _ => {}
                }
            }
        }
    }
}
