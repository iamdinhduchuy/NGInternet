# 🔌 Rust Core Server Control API (`web/` ↔ `server/`)

Specification for HTTP/WebSocket endpoints exposed by the **Rust Core Server** to the **Next.js Cashier & Admin App**. Every request requires `Authorization: Bearer <supabase_jwt>`.

---

## 1. General Conventions

- **Base URL (LAN):** `http://<server-lan-ip>:8080/api/v1`
- **Authentication:** The Rust Server verifies the Supabase Auth JWT signature and requires `admin` or `cashier` role claims in `app_metadata` (`401`/`403` otherwise).
- **Idempotency:** Financial endpoints (`topup`, `orders`, `close`) require an `Idempotency-Key: <uuid>` header to prevent duplicate execution on double-clicks or network retries.

---

## 2. Workstation Control Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/machines/{id}/wol` | Sends a Wake-on-LAN Magic Packet to the machine's `mac_address`. |
| `POST` | `/machines/{id}/power` | Sends `SHUTDOWN`, `RESTART`, or `LOCK` to an online C++ Agent. |
| `POST` | `/machines/{id}/approve` | Approves a pending pairing request during provisioning and issues a `device_token`. |
| `POST` | `/machines/{id}/message` | Sends a popup notification to the workstation overlay. |

---

## 3. Session & Wallet Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/sessions/open-guest` | Opens a `POSTPAID_GUEST` session, sets status to `IN_USE`, and pushes `UNLOCK_WORKSTATION`. |
| `POST` | `/sessions/{id}/transfer` | Atomically transfers an active session to `target_machine_id`, locking the old PC and unlocking the new one. |
| `POST` | `/sessions/{id}/close` | Force-closes a session (settles postpaid balance or returns prepaid PC to `LOCKED`). |
| `POST` | `/members/{id}/topup` | Credits `main_amount_vnd` and `bonus_amount_vnd` via `fn_apply_member_tx` and pushes `BALANCE_SYNC` if online. |

---

## 4. F&B & Shift Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/orders` | Creates an F&B order (wallet or cash payment) and atomically decrements product stock. |
| `PATCH` | `/orders/{id}/status` | Advances order state (`PREPARING` → `DELIVERED` / `CANCELLED`). |
| `POST` | `/shifts/open` & `/shifts/close` | Opens and closes a cashier shift with cash drawer vs. ledger reconciliation. |
