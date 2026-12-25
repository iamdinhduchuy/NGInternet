use crate::config::ServerConfig;
use crate::store::DemoStore;
use dashmap::DashMap;
use ng_protocol::{AgentCommand, CashierEvent};
use sqlx::PgPool;
use sqlx::postgres::PgPoolOptions;
use std::sync::Arc;
use tokio::sync::{RwLock, broadcast, mpsc};
use uuid::Uuid;

#[derive(Clone)]
pub struct AppState {
    pub config: ServerConfig,
    pub store: Arc<RwLock<DemoStore>>,
    pub pg_pool: Option<PgPool>,
    pub cashier_tx: broadcast::Sender<CashierEvent>,
    pub agent_conns: Arc<DashMap<Uuid, mpsc::Sender<AgentCommand>>>,
}

impl AppState {
    pub async fn initialize(config: ServerConfig) -> Self {
        let pg_pool = if let Some(url) = &config.database_url {
            match PgPoolOptions::new().max_connections(10).connect(url).await {
                Ok(pool) => {
                    tracing::info!("Connected to PostgreSQL pool");
                    Some(pool)
                }
                Err(err) => {
                    tracing::warn!(
                        "Failed to connect PostgreSQL ({err}); falling back to demo store"
                    );
                    None
                }
            }
        } else {
            None
        };

        let (cashier_tx, _) = broadcast::channel(256);

        Self {
            config,
            store: Arc::new(RwLock::new(DemoStore::seeded())),
            pg_pool,
            cashier_tx,
            agent_conns: Arc::new(DashMap::new()),
        }
    }

    pub async fn broadcast_snapshot(&self) {
        let snap = {
            let guard = self.store.read().await;
            guard.snapshot(self.config.demo_mode)
        };
        let _ = self.cashier_tx.send(CashierEvent::Snapshot(Box::new(snap)));
    }

    pub fn notify_cashiers(&self, level: &str, message: impl Into<String>) {
        let _ = self.cashier_tx.send(CashierEvent::Notice {
            level: level.to_string(),
            message: message.into(),
        });
    }

    pub async fn send_agent_command(&self, machine_id: Uuid, cmd: AgentCommand) {
        if let Some(tx) = self.agent_conns.get(&machine_id) {
            let _ = tx.send(cmd).await;
        }
    }
}
