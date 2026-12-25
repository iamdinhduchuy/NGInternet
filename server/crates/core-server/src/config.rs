use std::net::SocketAddr;

#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub bind_addr: SocketAddr,
    pub demo_mode: bool,
    pub billing_tick_secs: u64,
    pub database_url: Option<String>,
}

impl ServerConfig {
    pub fn from_env() -> Result<Self, String> {
        let raw_addr = std::env::var("NG_BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".to_string());
        let bind_addr: SocketAddr = raw_addr
            .parse()
            .map_err(|err| format!("Invalid NG_BIND_ADDR '{raw_addr}': {err}"))?;

        let demo_mode = std::env::var("NG_DEMO_MODE")
            .map(|v| !matches!(v.to_ascii_lowercase().as_str(), "false" | "0" | "no"))
            .unwrap_or(true);

        let billing_tick_secs = std::env::var("NG_BILLING_TICK_SECS")
            .ok()
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|v| *v >= 1)
            .unwrap_or(5);

        let database_url = std::env::var("DATABASE_URL")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty());

        Ok(Self {
            bind_addr,
            demo_mode,
            billing_tick_secs,
            database_url,
        })
    }
}
