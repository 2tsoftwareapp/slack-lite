use std::sync::Arc;

use crate::database::LocalDatabase;
use crate::providers::browser_session::BrowserSessionProvider;
use crate::providers::SlackProvider;
use crate::session::recovery::SessionRecovery;
use crate::session::storage::CredentialStore;

pub struct AppState {
    pub db: LocalDatabase,
    pub cred_store: CredentialStore,
    pub recovery: SessionRecovery,
    pub provider: Arc<dyn SlackProvider>,
}

impl AppState {
    pub fn new(db: LocalDatabase, cred_store: CredentialStore) -> Self {
        let recovery = SessionRecovery::new();
        let provider = Arc::new(BrowserSessionProvider::new(
            cred_store.clone(),
            db.clone(),
            recovery.clone(),
        ));
        Self {
            db,
            cred_store,
            recovery,
            provider,
        }
    }
}
