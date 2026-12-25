use crate::error::AppError;
use crate::gateway::ws_agent_handler;
use crate::state::AppState;
use crate::wol;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, State};
use axum::http::HeaderMap;
use axum::response::IntoResponse;
use axum::routing::{get, patch, post};
use axum::{Json, Router};
use chrono::Utc;
use ng_protocol::{
    AgentCommand, CashierEvent, FloorSnapshot, MachineStatus, MemberView, OrderStatus, OrderView,
    PaymentMethod, SessionView, ShiftView, TxType, WalletTxView,
};
use serde::{Deserialize, Serialize};
use tower_http::cors::CorsLayer;
use uuid::Uuid;

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health_check))
        .route("/ws/agent", get(ws_agent_handler))
        .route("/api/v1/snapshot", get(get_snapshot))
        .route("/api/v1/ws/cashier", get(ws_cashier_handler))
        .route("/api/v1/members", post(create_member))
        .route(
            "/api/v1/members/{id}/transactions",
            get(get_member_transactions),
        )
        .route("/api/v1/members/{id}/topup", post(topup_member))
        .route("/api/v1/machines/{id}/wol", post(wake_machine))
        .route("/api/v1/machines/{id}/power", post(machine_power))
        .route("/api/v1/machines/{id}/message", post(message_machine))
        .route("/api/v1/sessions/open-guest", post(open_guest_session))
        .route("/api/v1/sessions/open-member", post(open_member_session))
        .route("/api/v1/sessions/{id}/transfer", post(transfer_session))
        .route("/api/v1/sessions/{id}/close", post(close_session))
        .route("/api/v1/orders", post(create_order))
        .route("/api/v1/orders/{id}/status", patch(update_order_status))
        .route("/api/v1/shifts/open", post(open_shift))
        .route("/api/v1/shifts/close", post(close_shift))
        .layer(CorsLayer::permissive())
        .with_state(state)
}

#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    demo_mode: bool,
    postgres_connected: bool,
}

async fn health_check(State(state): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        demo_mode: state.config.demo_mode,
        postgres_connected: state.pg_pool.is_some(),
    })
}

async fn get_snapshot(State(state): State<AppState>) -> Json<FloorSnapshot> {
    let guard = state.store.read().await;
    Json(guard.snapshot(state.config.demo_mode))
}

async fn ws_cashier_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_cashier_socket(socket, state))
}

async fn handle_cashier_socket(mut socket: WebSocket, state: AppState) {
    let mut rx = state.cashier_tx.subscribe();
    let initial = {
        let guard = state.store.read().await;
        CashierEvent::Snapshot(Box::new(guard.snapshot(state.config.demo_mode)))
    };

    if let Ok(text) = serde_json::to_string(&initial)
        && socket.send(Message::Text(text.into())).await.is_err()
    {
        return;
    }

    loop {
        tokio::select! {
            evt = rx.recv() => {
                match evt {
                    Ok(event) => {
                        if let Ok(text) = serde_json::to_string(&event)
                            && socket.send(Message::Text(text.into())).await.is_err()
                        {
                            break;
                        }
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {
                        let snap = {
                            let guard = state.store.read().await;
                            CashierEvent::Snapshot(Box::new(guard.snapshot(state.config.demo_mode)))
                        };
                        if let Ok(text) = serde_json::to_string(&snap)
                            && socket.send(Message::Text(text.into())).await.is_err()
                        {
                            break;
                        }
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                }
            }
            incoming = socket.recv() => {
                match incoming {
                    Some(Ok(Message::Close(_))) | None => break,
                    _ => {}
                }
            }
        }
    }
}

#[derive(Deserialize)]
struct CreateMemberRequest {
    username: String,
    full_name: String,
    phone: String,
    tier: String,
}

async fn create_member(
    State(state): State<AppState>,
    Json(req): Json<CreateMemberRequest>,
) -> Result<Json<MemberView>, AppError> {
    let member = {
        let mut guard = state.store.write().await;
        guard.create_member(req.username, req.full_name, req.phone, req.tier)?
    };
    state.broadcast_snapshot().await;
    Ok(Json(member))
}

async fn get_member_transactions(
    State(state): State<AppState>,
    Path(member_id): Path<Uuid>,
) -> Json<Vec<WalletTxView>> {
    let guard = state.store.read().await;
    let mut txs: Vec<WalletTxView> = guard
        .transactions
        .iter()
        .filter(|t| t.member_id == member_id)
        .cloned()
        .collect();
    txs.sort_by_key(|a| std::cmp::Reverse(a.id));
    Json(txs)
}

#[derive(Deserialize)]
struct TopupRequest {
    main_amount_vnd: i64,
    #[serde(default)]
    bonus_amount_vnd: i64,
    note: Option<String>,
    idempotency_key: Option<String>,
}

async fn topup_member(
    State(state): State<AppState>,
    Path(member_id): Path<Uuid>,
    headers: HeaderMap,
    Json(req): Json<TopupRequest>,
) -> Result<Json<WalletTxView>, AppError> {
    if req.main_amount_vnd <= 0 && req.bonus_amount_vnd <= 0 {
        return Err(AppError::BadRequest(
            "Top-up amount must be greater than zero".to_string(),
        ));
    }
    if req.main_amount_vnd < 0 || req.bonus_amount_vnd < 0 {
        return Err(AppError::BadRequest(
            "Top-up deltas cannot be negative".to_string(),
        ));
    }

    let idempotency_key = extract_idempotency_key(&headers, req.idempotency_key)?;

    let (tx, online_machine_info) = {
        let mut guard = state.store.write().await;
        let tx = guard.apply_member_tx(crate::store::MemberTxInput {
            member_id,
            session_id: None,
            tx_type: TxType::Topup,
            main_delta_vnd: req.main_amount_vnd,
            bonus_delta_vnd: req.bonus_amount_vnd,
            idempotency_key,
            note: req.note,
        })?;
        let active_machine = guard
            .sessions
            .iter()
            .find(|s| {
                s.member_id == Some(member_id) && s.status == ng_protocol::SessionStatus::Active
            })
            .map(|s| {
                let est_mins = if s.hourly_rate_vnd > 0 {
                    ((tx.main_after_vnd + tx.bonus_after_vnd) * 60) / s.hourly_rate_vnd
                } else {
                    0
                };
                (
                    s.machine_id,
                    tx.main_after_vnd,
                    tx.bonus_after_vnd,
                    est_mins,
                )
            });
        (tx, active_machine)
    };

    if let Some((mid, main_after, bonus_after, est_mins)) = online_machine_info {
        state
            .send_agent_command(
                mid,
                AgentCommand::BalanceSync {
                    main_balance_vnd: main_after,
                    bonus_balance_vnd: bonus_after,
                    estimated_minutes_left: est_mins,
                },
            )
            .await;
    }

    state.broadcast_snapshot().await;
    Ok(Json(tx))
}

#[derive(Serialize)]
struct ActionAck {
    ok: bool,
    detail: String,
}

async fn wake_machine(
    State(state): State<AppState>,
    Path(machine_id): Path<Uuid>,
) -> Result<Json<ActionAck>, AppError> {
    let (code, mac) = {
        let mut guard = state.store.write().await;
        let m = guard
            .machines
            .iter_mut()
            .find(|m| m.id == machine_id)
            .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;
        let mac = m.mac_address.clone();
        let code = m.code.clone();
        if state.config.demo_mode && m.status == MachineStatus::Offline {
            m.status = MachineStatus::Locked;
            m.agent_connected = true;
            m.last_seen_at = Some(Utc::now());
        }
        (code, mac)
    };

    if !state.config.demo_mode {
        wol::send_magic_packet(&mac).await?;
    } else {
        let _ = wol::build_magic_packet(&mac)?;
    }

    state.broadcast_snapshot().await;
    Ok(Json(ActionAck {
        ok: true,
        detail: format!("Wake-on-LAN Magic Packet dispatched to {code} ({mac})"),
    }))
}

#[derive(Deserialize)]
struct PowerRequest {
    action: String,
}

async fn machine_power(
    State(state): State<AppState>,
    Path(machine_id): Path<Uuid>,
    Json(req): Json<PowerRequest>,
) -> Result<Json<ActionAck>, AppError> {
    let action = req.action.trim().to_ascii_uppercase();
    let code = {
        let mut guard = state.store.write().await;
        let active_sid = guard
            .sessions
            .iter()
            .find(|s| s.machine_id == machine_id && s.status == ng_protocol::SessionStatus::Active)
            .map(|s| s.id);

        if matches!(
            action.as_str(),
            "SHUTDOWN" | "RESTART" | "LOCK" | "MAINTENANCE"
        ) && let Some(sid) = active_sid
        {
            guard.close_session(sid)?;
        }

        let m = guard
            .machines
            .iter_mut()
            .find(|m| m.id == machine_id)
            .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;

        match action.as_str() {
            "SHUTDOWN" => {
                m.status = MachineStatus::Offline;
                m.agent_connected = false;
            }
            "RESTART" | "LOCK" => {
                m.status = MachineStatus::Locked;
            }
            "MAINTENANCE" => {
                m.status = if m.status == MachineStatus::Maintenance {
                    MachineStatus::Locked
                } else {
                    MachineStatus::Maintenance
                };
            }
            _ => {
                return Err(AppError::BadRequest(format!(
                    "Unsupported power action '{action}'"
                )));
            }
        }
        m.code.clone()
    };

    if matches!(action.as_str(), "SHUTDOWN" | "RESTART") {
        state
            .send_agent_command(
                machine_id,
                AgentCommand::SystemCommand {
                    action: action.clone(),
                },
            )
            .await;
    } else if action == "LOCK" {
        state
            .send_agent_command(
                machine_id,
                AgentCommand::LockWorkstation {
                    reason: "ADMIN_LOCK".to_string(),
                },
            )
            .await;
    }

    state.broadcast_snapshot().await;
    Ok(Json(ActionAck {
        ok: true,
        detail: format!("Executed {action} on {code}"),
    }))
}

#[derive(Deserialize)]
struct MessageRequest {
    text: String,
}

async fn message_machine(
    State(state): State<AppState>,
    Path(machine_id): Path<Uuid>,
    Json(req): Json<MessageRequest>,
) -> Result<Json<ActionAck>, AppError> {
    let text = req.text.trim().to_string();
    if text.is_empty() {
        return Err(AppError::BadRequest("Message cannot be empty".to_string()));
    }
    let code = {
        let guard = state.store.read().await;
        guard
            .machines
            .iter()
            .find(|m| m.id == machine_id)
            .map(|m| m.code.clone())
            .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?
    };

    state
        .send_agent_command(
            machine_id,
            AgentCommand::AdminNotice {
                level: "INFO".to_string(),
                text,
            },
        )
        .await;

    Ok(Json(ActionAck {
        ok: true,
        detail: format!("Notice sent to {code}"),
    }))
}

#[derive(Deserialize)]
struct OpenGuestRequest {
    machine_id: Uuid,
}

async fn open_guest_session(
    State(state): State<AppState>,
    Json(req): Json<OpenGuestRequest>,
) -> Result<Json<SessionView>, AppError> {
    let session = {
        let mut guard = state.store.write().await;
        guard.open_guest_session(req.machine_id)?
    };

    state
        .send_agent_command(
            session.machine_id,
            AgentCommand::UnlockWorkstation {
                session_id: session.id,
                display_name: "Guest (Postpaid)".to_string(),
                main_balance_vnd: 0,
                bonus_balance_vnd: 0,
                hourly_rate_vnd: session.hourly_rate_vnd,
            },
        )
        .await;

    state.broadcast_snapshot().await;
    Ok(Json(session))
}

#[derive(Deserialize)]
struct OpenMemberRequest {
    machine_id: Uuid,
    member_id: Uuid,
}

async fn open_member_session(
    State(state): State<AppState>,
    Json(req): Json<OpenMemberRequest>,
) -> Result<Json<SessionView>, AppError> {
    let (session, main_bal, bonus_bal, display_name) = {
        let mut guard = state.store.write().await;
        let session = guard.open_member_session(req.machine_id, req.member_id)?;
        let member = guard
            .members
            .iter()
            .find(|m| m.id == req.member_id)
            .ok_or_else(|| AppError::NotFound("Member not found".to_string()))?;
        (
            session,
            member.main_balance_vnd,
            member.bonus_balance_vnd,
            member.username.clone(),
        )
    };

    state
        .send_agent_command(
            session.machine_id,
            AgentCommand::UnlockWorkstation {
                session_id: session.id,
                display_name,
                main_balance_vnd: main_bal,
                bonus_balance_vnd: bonus_bal,
                hourly_rate_vnd: session.hourly_rate_vnd,
            },
        )
        .await;

    state.broadcast_snapshot().await;
    Ok(Json(session))
}

#[derive(Deserialize)]
struct TransferRequest {
    target_machine_id: Uuid,
}

async fn transfer_session(
    State(state): State<AppState>,
    Path(session_id): Path<Uuid>,
    Json(req): Json<TransferRequest>,
) -> Result<Json<SessionView>, AppError> {
    let (session, old_machine_id) = {
        let mut guard = state.store.write().await;
        guard.transfer_session(session_id, req.target_machine_id)?
    };

    state
        .send_agent_command(
            old_machine_id,
            AgentCommand::LockWorkstation {
                reason: "SWITCH_MACHINE".to_string(),
            },
        )
        .await;
    state
        .send_agent_command(
            session.machine_id,
            AgentCommand::UnlockWorkstation {
                session_id: session.id,
                display_name: session
                    .member_username
                    .clone()
                    .unwrap_or_else(|| "Guest (Postpaid)".to_string()),
                main_balance_vnd: 0,
                bonus_balance_vnd: 0,
                hourly_rate_vnd: session.hourly_rate_vnd,
            },
        )
        .await;

    state.broadcast_snapshot().await;
    Ok(Json(session))
}

async fn close_session(
    State(state): State<AppState>,
    Path(session_id): Path<Uuid>,
) -> Result<Json<SessionView>, AppError> {
    let session = {
        let mut guard = state.store.write().await;
        guard.close_session(session_id)?
    };

    state
        .send_agent_command(
            session.machine_id,
            AgentCommand::LockWorkstation {
                reason: "ADMIN_LOCK".to_string(),
            },
        )
        .await;

    state.broadcast_snapshot().await;
    Ok(Json(session))
}

#[derive(Deserialize)]
struct OrderItemInput {
    product_id: Uuid,
    qty: i32,
}

#[derive(Deserialize)]
struct CreateOrderRequest {
    machine_id: Option<Uuid>,
    payment_method: PaymentMethod,
    items: Vec<OrderItemInput>,
    note: Option<String>,
    idempotency_key: Option<String>,
}

async fn create_order(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<OrderView>, AppError> {
    let idempotency_key = extract_idempotency_key(&headers, req.idempotency_key)?;
    let items: Vec<(Uuid, i32)> = req
        .items
        .into_iter()
        .map(|i| (i.product_id, i.qty))
        .collect();

    let order = {
        let mut guard = state.store.write().await;
        guard.place_order(
            req.machine_id,
            req.payment_method,
            items,
            idempotency_key,
            req.note,
        )?
    };

    state.notify_cashiers(
        "INFO",
        format!(
            "New F&B order ({} VND){}",
            order.total_vnd,
            order
                .machine_code
                .as_deref()
                .map(|c| format!(" from {c}"))
                .unwrap_or_default()
        ),
    );
    state.broadcast_snapshot().await;
    Ok(Json(order))
}

#[derive(Deserialize)]
struct UpdateOrderStatusRequest {
    status: OrderStatus,
}

async fn update_order_status(
    State(state): State<AppState>,
    Path(order_id): Path<Uuid>,
    Json(req): Json<UpdateOrderStatusRequest>,
) -> Result<Json<OrderView>, AppError> {
    let order = {
        let mut guard = state.store.write().await;
        guard.update_order_status(order_id, req.status)?
    };
    state.broadcast_snapshot().await;
    Ok(Json(order))
}

#[derive(Deserialize)]
struct OpenShiftRequest {
    cashier_name: String,
    opening_cash_vnd: i64,
}

async fn open_shift(
    State(state): State<AppState>,
    Json(req): Json<OpenShiftRequest>,
) -> Result<Json<ShiftView>, AppError> {
    let shift = {
        let mut guard = state.store.write().await;
        guard.open_shift(req.cashier_name, req.opening_cash_vnd)?
    };
    state.broadcast_snapshot().await;
    Ok(Json(shift))
}

#[derive(Deserialize)]
struct CloseShiftRequest {
    actual_cash_vnd: i64,
    note: Option<String>,
}

async fn close_shift(
    State(state): State<AppState>,
    Json(req): Json<CloseShiftRequest>,
) -> Result<Json<ShiftView>, AppError> {
    let shift = {
        let mut guard = state.store.write().await;
        guard.close_shift(req.actual_cash_vnd, req.note)?
    };
    state.broadcast_snapshot().await;
    Ok(Json(shift))
}

fn extract_idempotency_key(
    headers: &HeaderMap,
    body_key: Option<String>,
) -> Result<String, AppError> {
    if let Some(val) = headers
        .get("idempotency-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        return Ok(val.to_string());
    }
    if let Some(val) = body_key
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
    {
        return Ok(val);
    }
    Err(AppError::BadRequest(
        "Missing Idempotency-Key header".to_string(),
    ))
}

#[cfg(test)]
mod tests {
    use super::build_router;
    use crate::config::ServerConfig;
    use crate::state::AppState;
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use tower::ServiceExt;

    #[tokio::test]
    async fn snapshot_and_idempotent_topup_http_flow() {
        let config = ServerConfig {
            bind_addr: "127.0.0.1:0".parse().expect("valid addr"),
            demo_mode: true,
            billing_tick_secs: 5,
            database_url: None,
        };
        let state = AppState::initialize(config).await;
        let app = build_router(state.clone());

        let snap_res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/v1/snapshot")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(snap_res.status(), StatusCode::OK);

        let member_id = {
            let guard = state.store.read().await;
            guard.members[0].id
        };

        let topup_res = app
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/members/{member_id}/topup"))
                    .header("content-type", "application/json")
                    .header("idempotency-key", "http-test-key-1")
                    .body(Body::from(
                        r#"{"main_amount_vnd":25000,"bonus_amount_vnd":5000}"#,
                    ))
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(topup_res.status(), StatusCode::OK);
    }
}
