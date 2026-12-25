mod api;
mod billing;
mod config;
mod error;
mod gateway;
mod state;
mod store;
mod wol;

use crate::config::ServerConfig;
use crate::state::AppState;
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("ng_core_server=info,tower_http=info")),
        )
        .init();

    let config = ServerConfig::from_env().map_err(std::io::Error::other)?;
    let bind_addr = config.bind_addr;
    let demo_mode = config.demo_mode;
    let state = AppState::initialize(config).await;

    tokio::spawn(billing::run_billing_loop(state.clone()));

    let app = api::build_router(state);
    let listener = TcpListener::bind(bind_addr).await?;
    tracing::info!(
        "NGInternet Core Server listening on http://{} (demo_mode={})",
        bind_addr,
        demo_mode
    );

    axum::serve(listener, app).await?;
    Ok(())
}
