//! Shared wire contracts for NGInternet between the Rust Core Server,
//! the Next.js Cashier App, and future C++ Workstation Agents.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum MachineStatus {
    Offline,
    Locked,
    InUse,
    Disconnected,
    Maintenance,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SessionType {
    PrepaidMember,
    PostpaidGuest,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SessionStatus {
    Active,
    PausedOffline,
    Closed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum TxType {
    Topup,
    SessionCharge,
    FnbPurchase,
    Refund,
    Adjustment,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OrderStatus {
    Pending,
    Preparing,
    Delivered,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum PaymentMethod {
    Wallet,
    Cash,
    SessionTab,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ShiftStatus {
    Open,
    Closed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MachineGroupView {
    pub id: Uuid,
    pub code: String,
    pub name: String,
    pub hourly_rate_vnd: i64,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MachineView {
    pub id: Uuid,
    pub group_id: Uuid,
    pub group_code: String,
    pub code: String,
    pub mac_address: String,
    pub local_ip: String,
    pub status: MachineStatus,
    pub agent_connected: bool,
    pub last_seen_at: Option<DateTime<Utc>>,
    pub cpu_temp_c: Option<u8>,
    pub gpu_temp_c: Option<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MemberView {
    pub id: Uuid,
    pub username: String,
    pub full_name: String,
    pub phone: String,
    pub tier: String,
    pub main_balance_vnd: i64,
    pub bonus_balance_vnd: i64,
    pub is_locked: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionView {
    pub id: Uuid,
    pub machine_id: Uuid,
    pub machine_code: String,
    pub member_id: Option<Uuid>,
    pub member_username: Option<String>,
    pub session_type: SessionType,
    pub status: SessionStatus,
    pub hourly_rate_vnd: i64,
    pub started_at: DateTime<Utc>,
    pub last_billed_at: DateTime<Utc>,
    pub ended_at: Option<DateTime<Utc>>,
    pub total_charged_vnd: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WalletTxView {
    pub id: i64,
    pub member_id: Uuid,
    pub member_username: String,
    pub session_id: Option<Uuid>,
    pub tx_type: TxType,
    pub main_delta_vnd: i64,
    pub bonus_delta_vnd: i64,
    pub main_after_vnd: i64,
    pub bonus_after_vnd: i64,
    pub idempotency_key: String,
    pub note: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProductView {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    pub price_vnd: i64,
    pub stock_qty: i32,
    pub is_available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderItemView {
    pub product_id: Uuid,
    pub product_name: String,
    pub qty: i32,
    pub unit_price_vnd: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderView {
    pub id: Uuid,
    pub machine_id: Option<Uuid>,
    pub machine_code: Option<String>,
    pub session_id: Option<Uuid>,
    pub member_id: Option<Uuid>,
    pub payment_method: PaymentMethod,
    pub status: OrderStatus,
    pub total_vnd: i64,
    pub note: Option<String>,
    pub items: Vec<OrderItemView>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShiftView {
    pub id: Uuid,
    pub cashier_name: String,
    pub status: ShiftStatus,
    pub opened_at: DateTime<Utc>,
    pub closed_at: Option<DateTime<Utc>>,
    pub opening_cash_vnd: i64,
    pub cash_topup_vnd: i64,
    pub cash_fnb_vnd: i64,
    pub cash_guest_vnd: i64,
    pub expected_cash_vnd: i64,
    pub actual_cash_vnd: Option<i64>,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FloorSnapshot {
    pub demo_mode: bool,
    pub server_time: DateTime<Utc>,
    pub branch_name: String,
    pub groups: Vec<MachineGroupView>,
    pub machines: Vec<MachineView>,
    pub members: Vec<MemberView>,
    pub active_sessions: Vec<SessionView>,
    pub recent_transactions: Vec<WalletTxView>,
    pub products: Vec<ProductView>,
    pub orders: Vec<OrderView>,
    pub active_shift: Option<ShiftView>,
    pub shift_history: Vec<ShiftView>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CashierEvent {
    Snapshot(Box<FloorSnapshot>),
    Notice { level: String, message: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AgentCommand {
    HelloAck {
        machine_id: Uuid,
        machine_code: String,
        heartbeat_interval_sec: u64,
    },
    UnlockWorkstation {
        session_id: Uuid,
        display_name: String,
        main_balance_vnd: i64,
        bonus_balance_vnd: i64,
        hourly_rate_vnd: i64,
    },
    LockWorkstation {
        reason: String,
    },
    BalanceSync {
        main_balance_vnd: i64,
        bonus_balance_vnd: i64,
        estimated_minutes_left: i64,
    },
    SystemCommand {
        action: String,
    },
    AdminNotice {
        level: String,
        text: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AgentInbound {
    AgentHello {
        machine_code: String,
        mac_address: String,
    },
    Heartbeat {
        cpu_temp_c: Option<u8>,
        gpu_temp_c: Option<u8>,
    },
    MemberLogout,
}
