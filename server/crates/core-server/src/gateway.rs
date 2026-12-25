use crate::state::AppState;
use axum::extract::State;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::response::IntoResponse;
use chrono::Utc;
use futures_util::{SinkExt, StreamExt};
use ng_protocol::{AgentCommand, AgentInbound, MachineStatus};
use tokio::sync::mpsc;
use uuid::Uuid;

pub async fn ws_agent_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_agent_socket(socket, state))
}

async fn handle_agent_socket(socket: WebSocket, state: AppState) {
    let (mut ws_tx, mut ws_rx) = socket.split();
    let (cmd_tx, mut cmd_rx) = mpsc::channel::<AgentCommand>(32);
    let mut bound_machine_id: Option<Uuid> = None;

    let writer = tokio::spawn(async move {
        while let Some(cmd) = cmd_rx.recv().await {
            let Ok(json) = serde_json::to_string(&cmd) else {
                continue;
            };
            if ws_tx.send(Message::Text(json.into())).await.is_err() {
                break;
            }
        }
    });

    while let Some(Ok(msg)) = ws_rx.next().await {
        let Message::Text(raw) = msg else {
            continue;
        };
        let Ok(inbound) = serde_json::from_str::<AgentInbound>(&raw) else {
            continue;
        };

        match inbound {
            AgentInbound::AgentHello {
                machine_code,
                mac_address: _,
            } => {
                let matched_id = {
                    let mut guard = state.store.write().await;
                    if let Some(machine) = guard
                        .machines
                        .iter_mut()
                        .find(|m| m.code.eq_ignore_ascii_case(machine_code.trim()))
                    {
                        machine.agent_connected = true;
                        machine.last_seen_at = Some(Utc::now());
                        if matches!(
                            machine.status,
                            MachineStatus::Offline | MachineStatus::Disconnected
                        ) {
                            machine.status = MachineStatus::Locked;
                        }
                        Some((machine.id, machine.code.clone()))
                    } else {
                        None
                    }
                };

                if let Some((mid, code)) = matched_id {
                    bound_machine_id = Some(mid);
                    state.agent_conns.insert(mid, cmd_tx.clone());
                    let _ = cmd_tx
                        .send(AgentCommand::HelloAck {
                            machine_id: mid,
                            machine_code: code,
                            heartbeat_interval_sec: 5,
                        })
                        .await;
                    state.broadcast_snapshot().await;
                }
            }
            AgentInbound::Heartbeat {
                cpu_temp_c,
                gpu_temp_c,
            } => {
                if let Some(mid) = bound_machine_id {
                    let mut guard = state.store.write().await;
                    if let Some(machine) = guard.machines.iter_mut().find(|m| m.id == mid) {
                        machine.last_seen_at = Some(Utc::now());
                        machine.cpu_temp_c = cpu_temp_c;
                        machine.gpu_temp_c = gpu_temp_c;
                    }
                }
            }
            AgentInbound::MemberLogout => {
                if let Some(mid) = bound_machine_id {
                    let session_id = {
                        let guard = state.store.read().await;
                        guard
                            .sessions
                            .iter()
                            .find(|s| {
                                s.machine_id == mid
                                    && s.status == ng_protocol::SessionStatus::Active
                            })
                            .map(|s| s.id)
                    };
                    if let Some(sid) = session_id {
                        let mut guard = state.store.write().await;
                        let _ = guard.close_session(sid);
                        drop(guard);
                        state
                            .send_agent_command(
                                mid,
                                AgentCommand::LockWorkstation {
                                    reason: "LOGOUT".to_string(),
                                },
                            )
                            .await;
                        state.broadcast_snapshot().await;
                    }
                }
            }
        }
    }

    if let Some(mid) = bound_machine_id {
        state.agent_conns.remove(&mid);
        {
            let mut guard = state.store.write().await;
            if let Some(machine) = guard.machines.iter_mut().find(|m| m.id == mid) {
                machine.agent_connected = false;
                if machine.status == MachineStatus::Locked {
                    machine.status = MachineStatus::Disconnected;
                }
            }
        }
        state.broadcast_snapshot().await;
    }

    writer.abort();
}
