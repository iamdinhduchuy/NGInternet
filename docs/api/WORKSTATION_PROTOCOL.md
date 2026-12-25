# 🛡️ Workstation WebSocket Protocol (`client/` ↔ `server/`)

Specification for the TLS WebSocket protocol (JSON envelope `{ "type": "...", "req_id": "...", "ts": ..., "payload": { ... } }`) between the **C++ Workstation Agent** and the **Rust Core Server** on port `:9001`.

---

## 1. Handshake & Device Authentication

1. The workstation connects to `wss://<server-ip>:9001/ws/agent`.
2. It sends `AGENT_HELLO`:
   ```json
   {
     "type": "AGENT_HELLO",
     "payload": {
       "device_token": "<token-stored-via-DPAPI>",
       "mac_address": "AA:BB:CC:DD:EE:FF",
       "hw_uuid": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
       "agent_version": "0.1.0"
     }
   }
   ```
3. **If valid:** Rust replies with `HELLO_ACK` (including current state `LOCKED` or `UNLOCK` if recovering an active session, plus `heartbeat_interval_sec`).
4. **If unprovisioned:** The agent sends `PROVISION_REQUEST` and waits for cashier approval in the Next.js console.

---

## 2. Workstation → Server Messages (`Client -> Server`)

| Message `type` | Trigger | Key Payload Fields |
|---|---|---|
| `HEARTBEAT` | Every 5–10 seconds | `session_id`, `is_locked`, `cpu_temp_c`, `gpu_temp_c`, `ram_used_pct` |
| `MEMBER_LOGIN` | Player submits credentials on lock screen | `username`, `password` |
| `MEMBER_LOGOUT` | Player clicks logout in overlay widget | `session_id` |
| `CHANGE_PASSWORD` | Player changes password from overlay | `session_id`, `old_password`, `new_password` |
| `FNB_ORDER_CREATE` | Player orders food/drinks from workstation | `session_id`, `items: [{ product_id, qty }]`, `payment_method` |
| `CHAT_MESSAGE` | Player sends a message to cashier | `session_id`, `text` |

---

## 3. Server → Workstation Commands (`Server -> Client`)

| Message `type` | Purpose | Key Payload Fields |
|---|---|---|
| `UNLOCK_WORKSTATION` | Unlocks screen after login or cashier guest-open | `session_id`, `member_name`, `main_balance_vnd`, `bonus_balance_vnd`, `hourly_rate_vnd` |
| `LOCK_WORKSTATION` | Locks screen on zero balance, logout, or admin lock | `reason` (`OUT_OF_BALANCE`, `LOGOUT`, `ADMIN_LOCK`, `SWITCH_MACHINE`) |
| `BALANCE_SYNC` | Pushes updated balance / time remaining on tick or top-up | `main_balance_vnd`, `bonus_balance_vnd`, `estimated_minutes_left` |
| `SYSTEM_COMMAND` | Remote power control | `action` (`SHUTDOWN`, `RESTART`, `SLEEP`) |
| `ADMIN_NOTICE` | Displays a cashier notice or chat reply | `level` (`INFO`, `WARN`), `text` |
| `OTA_UPDATE_AVAILABLE` | Triggers client self-update when machine is idle | `version`, `download_url`, `sha256` |
