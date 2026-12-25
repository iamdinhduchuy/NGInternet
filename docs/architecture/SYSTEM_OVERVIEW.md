# 🖥️ System Overview (No Virtual Disk Architecture)

This document describes the overall architecture of **NGInternet**, designed **without** a custom virtual-disk/bootrom server so all engineering effort focuses on billing accuracy, workstation control, and cafe operations.

---

## 1. "No Virtual Disk" Scope & Implications

- **Explicitly out of scope:** PXE boot, TFTP, iSCSI/NBD block streaming, RAM writeback caches, and OS image management.
- **Workstation assumption:** Workstations boot from local physical SSDs or rely on a separate third-party diskless solution (e.g., iCafe8, CCBoot).
- **Architectural consequences:**
  - The server footprint stays lightweight and focused on financial integrity, low-latency LAN control, and anti-tamper session enforcement.
  - Because local SSDs persist state across reboots, the server includes an **OTA Auto-Update** endpoint to distribute signed/checksummed C++ Agent updates cleanly.

---

## 2. Layered Responsibilities

### Layer 1: Supabase Self-Hosted (Data, Auth, Realtime, Storage)
- **PostgreSQL:** Single source of truth for members, wallet balances, active/closed sessions, F&B inventory, and cashier shifts.
- **GoTrue (Auth):** Staff and admin authentication for the Next.js Cashier App.
- **Realtime:** Pushes table updates (`machines`, `orders`, system alerts) to the Next.js UI in real time.
- **Storage:** Hosts F&B product images and C++ Workstation Agent release binaries for OTA updates.

### Layer 2: Rust Core Server (`server/`)
A stateful LAN daemon handling real-time workloads that stateless HTTP APIs cannot cover:
1. **Workstation Gateway (`ws_gateway`):** Maintains persistent TLS WebSocket connections to all online workstations inside `DashMap<MachineId, MachineHandle>`.
2. **Billing Engine (`billing_engine`):**
   - Tracks `ACTIVE` sessions in memory for second-level accuracy without hammering Postgres.
   - **Flushes to PostgreSQL every 60 seconds**, and flushes immediately on critical events (logout, zero balance, machine switch, F&B order, top-up).
3. **Heartbeat Watchdog (`watchdog`):** Monitors workstation heartbeats (every 5–10s). If a machine goes silent beyond the threshold (e.g., 25s due to unplugged LAN, power loss, or service kill), it marks the machine `DISCONNECTED`/`OFFLINE` and safely suspends or closes the session.
4. **Control API (`control_api`):** Serves authenticated staff actions from the Next.js app (Wake-on-LAN, forced lock/shutdown, guest postpaid sessions, machine transfers, top-ups).

### Layer 3: Next.js Cashier & Admin App (`web/`)
- Connects to **Supabase Auth & Realtime** for live floor status, transaction history, and reports.
- Sends privileged operational commands to the **Rust Control API** using the staff user's Supabase JWT.

### Layer 4: C++ Workstation Agent (`client/` — Later Phase)
- Split into a **Windows Service (`SYSTEM`)** and a **Lock Screen UI (User Session)** connected exclusively to `ws_gateway`.
- Never connects directly to PostgreSQL or PostgREST.

---

## 3. Startup Crash Recovery

If the Rust Core Server crashes or loses power while sessions are active:
1. Run `startup_recovery()` before accepting new workstation or cashier connections.
2. Query all rows in `sessions WHERE status = 'ACTIVE'`.
3. Apply a customer-safe settlement policy: bill up to `last_billed_at` (or cap catch-up to at most one flush interval) and close or reconcile stale sessions with an audit log entry.
4. Reset `machines.status` to `OFFLINE` until each workstation completes a fresh WebSocket handshake.
