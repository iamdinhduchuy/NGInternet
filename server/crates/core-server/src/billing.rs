use crate::state::AppState;
use chrono::Utc;
use ng_protocol::AgentCommand;
use std::time::Duration;

/// Periodically bills all active sessions and broadcasts updated floor snapshots.
pub async fn run_billing_loop(state: AppState) {
    let interval_secs = state.config.billing_tick_secs.max(1);
    let mut ticker = tokio::time::interval(Duration::from_secs(interval_secs));

    loop {
        ticker.tick().await;
        let outcome = {
            let mut guard = state.store.write().await;
            guard.process_billing_tick(Utc::now())
        };

        for (machine_id, reason) in outcome.locked_machines {
            state
                .send_agent_command(machine_id, AgentCommand::LockWorkstation { reason })
                .await;
            state.notify_cashiers(
                "WARN",
                "A prepaid session ran out of balance and was locked.",
            );
        }

        for (machine_id, main_balance_vnd, bonus_balance_vnd, estimated_minutes_left) in
            outcome.balance_syncs
        {
            state
                .send_agent_command(
                    machine_id,
                    AgentCommand::BalanceSync {
                        main_balance_vnd,
                        bonus_balance_vnd,
                        estimated_minutes_left,
                    },
                )
                .await;
        }

        if outcome.updated {
            state.broadcast_snapshot().await;
        }
    }
}
