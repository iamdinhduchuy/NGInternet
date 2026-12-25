# 🧩 Functional Specifications

Each major milestone of **NGInternet** is tracked as an isolated functional specification (`FS-XX`) inside `docs/functional-spec/<slug>/`, containing a `README.md` (goals, flows, acceptance criteria) and `IMPLEMENTATION.md` once built.

---

## 📋 Phased Roadmap

| ID | Planned Directory | Scope | Status |
|---|---|---|---|
| **FS-01** | [`01-supabase-infra/`](01-supabase-infra/README.md) · [`DATABASE_SCHEMA_PLAN.md`](01-supabase-infra/DATABASE_SCHEMA_PLAN.md) | Attach `supabase/supabase` via git submodule, create LAN Docker Compose overrides, automated backup scripts, and initial PostgreSQL migrations (schema, ledger RPC, RLS). | 🔄 In Progress |
| **FS-02** | `02-rust-core-server/` | Rust workspace (`axum` + `tokio` + `sqlx`), workstation WebSocket gateway, `billing_engine`, heartbeat watchdog, Wake-on-LAN, and Cashier Control API. | ⏳ Planned |
| **FS-03** | [`03-nextjs-cashier-app/`](03-nextjs-cashier-app/README.md) | Next.js Cashier & Admin app (App Router + TypeScript + official `shadcn/ui`): staff auth, real-time floor map, member top-ups, open/transfer/lock sessions, and core reports. | 📝 Planned (Spec Ready) |
| **FS-04** | `04-fnb-pos-and-shifts/` | F&B menu, stock management, real-time order queue, thermal receipt printing, and cashier shift open/close reconciliation. | ⏳ Planned |
| **FS-05** | `05-cpp-workstation-agent/` | Windows C++20 Service (`SYSTEM`) + Lock Screen UI, anti-tamper supervision, DPAPI token storage, and OTA auto-update (no virtual disk). | ⏳ Later Phase |

---

## 📝 Spec Authoring Convention

When starting any `FS-XX` phase, create `docs/functional-spec/<slug>/README.md` covering:
1. **Goals & Non-Goals (Out of Scope)**.
2. **User / System Flows & State Transitions**.
3. **Database / API / Configuration Changes**.
4. **Verification & Acceptance Checklist**.
