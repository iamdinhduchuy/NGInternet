# 🏛️ Architecture Documentation

System design documentation for **NGInternet**, covering the **No Virtual Disk** model, the stateful **Rust Core Server**, **PostgreSQL (Supabase)** ledger invariants, and security boundaries.

```mermaid
graph LR
    NextJS["Next.js Cashier App<br/>(Cashier / Admin)"] -->|Auth / Realtime / Read| Kong["Supabase Kong Gateway"]
    NextJS -->|Control API / Billing Actions| Rust["Rust Core Server<br/>(axum + tokio)"]
    Rust -->|sqlx Pool (ACID RPC)| PG["PostgreSQL (Supabase)"]
    Rust -->|WebSocket TLS + Device Token| Cpp["C++ Workstation Agent<br/>(Windows PC)"]
    Rust -->|UDP Port 9| WOL["Wake-on-LAN Broadcast"]
```

## 📚 Architecture Documents

| Document | Focus | Description |
|---|---|---|
| [**`SYSTEM_OVERVIEW.md`**](SYSTEM_OVERVIEW.md) | **No-Virtual-Disk Architecture** | Why Rust Core Server is separated from Supabase, in-RAM billing ticks, heartbeat watchdog, and crash recovery. |
| [**`DATABASE_DESIGN.md`**](DATABASE_DESIGN.md) | **Schema & Wallet Ledger** | Core tables, partial unique indexes preventing double sessions, and `FOR UPDATE` RPCs preventing race conditions. |
| [**`SECURITY_AND_RLS.md`**](SECURITY_AND_RLS.md) | **Security & RLS** | Workstation isolation, Supabase Row-Level Security policies, `app_metadata` claims, and device provisioning. |

## 🔗 Related Links

- Repository invariants: [`AGENTS.md`](../../AGENTS.md)
- Supabase submodule setup: [`docs/infra/SUPABASE_SUBMODULE.md`](../infra/SUPABASE_SUBMODULE.md)
- Internal API & protocol specs: [`docs/api/README.md`](../api/README.md)
