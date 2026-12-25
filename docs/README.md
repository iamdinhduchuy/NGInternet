# 📚 NGInternet Documentation Hub

Centralized technical documentation portal for **NGInternet**, an internet-cafe (cybercafe) billing and operations system built **without** a custom virtual-disk/bootrom server, powered by **Supabase Self-Hosted**, a stateful **Rust Core Server**, a **Next.js** cashier/management web app, and a **C++** Windows workstation agent (planned for a later phase).

---

## 🧭 Navigation by Role

```mermaid
flowchart TD
    User([What are you working on?]) --> Infra[🐳 Infra / DevOps]
    User --> Backend[⚙️ Rust Core & Postgres Dev]
    User --> Frontend[🖥️ Next.js Cashier & Admin Dev]
    User --> Client[🛡️ C++ Workstation Agent Dev]
    User --> Ops[🏪 Cafe Operator / Tech Support]

    Infra --> InfraDocs["docs/infra/<br/>• Supabase Self-Host Submodule<br/>• Docker Overrides & Backups"]
    Backend --> ArchDocs["docs/architecture/ & docs/api/<br/>• System Overview (No Virtual Disk)<br/>• Database Ledger & RLS<br/>• Rust Control API & WS Protocol"]
    Frontend --> WebDocs["docs/api/ & docs/functional-spec/<br/>• Rust Control API & Supabase Realtime<br/>• FS-03: Next.js Cashier App"]
    Client --> ClientDocs["docs/api/WORKSTATION_PROTOCOL.md<br/>• Device Token Auth & Heartbeat<br/>• FS-05: C++ Agent Spec"]
    Ops --> OpsDocs["docs/operator/<br/>• LAN Server Setup & Troubleshooting"]
```

| Role | Primary Docs | Description |
|---|---|---|
| **🐳 Infra / DevOps** | [`infra/`](infra/README.md) | Managing the `supabase/supabase` git submodule, LAN Docker Compose overrides, environment templates, and automated PostgreSQL backups. |
| **⚙️ Rust & DB Dev** | [`architecture/`](architecture/README.md) & [`api/`](api/README.md) | No-virtual-disk system design, immutable wallet ledger (`wallet_transactions`), RLS policies, and Rust Core Server protocols. |
| **🖥️ Next.js Frontend Dev** | [`api/RUST_SERVER_API.md`](api/RUST_SERVER_API.md) & [`functional-spec/`](functional-spec/README.md) | Integrating Supabase Auth/Realtime and invoking hardware/billing actions via the Rust Control API. |
| **🛡️ C++ Client Dev** | [`api/WORKSTATION_PROTOCOL.md`](api/WORKSTATION_PROTOCOL.md) | WebSocket protocol contract between the Windows workstation agent and the Rust Core Server (later phase). |
| **🏪 Cafe Operator** | [`operator/`](operator/README.md) | LAN server deployment, shift handover procedures, and incident troubleshooting guides. |

---

## 🗂️ Documentation Sitemap

```text
docs/
├── README.md                          # Master Documentation Hub (this file)
│
├── infra/                             # Docker & Supabase Self-Hosted infrastructure
│   ├── README.md                      # Infrastructure overview and startup order
│   └── SUPABASE_SUBMODULE.md          # Git submodule workflow, Docker overrides, and backups
│
├── architecture/                      # System architecture, database, and security
│   ├── README.md                      # Multi-tier architecture overview
│   ├── SYSTEM_OVERVIEW.md             # No-virtual-disk architecture, Rust engine, crash recovery
│   ├── DATABASE_DESIGN.md             # Postgres schema, partial unique indexes, immutable ledger
│   └── SECURITY_AND_RLS.md            # RLS policies, workstation isolation, device provisioning
│
├── api/                               # Internal network protocols & API contracts
│   ├── README.md                      # LAN port map and traffic flows
│   ├── RUST_SERVER_API.md             # REST/WS API between Next.js Cashier App and Rust Core Server
│   └── WORKSTATION_PROTOCOL.md        # WebSocket protocol between Rust Core Server and C++ Client
│
├── functional-spec/                   # Phased feature specifications (FS-01..05)
│   └── README.md                      # Implementation roadmap and spec index
│
└── operator/                          # Deployment & operations manuals
    └── README.md                      # Operator documentation index
```

---

## ⚡ Agreed Implementation Roadmap

1. **Phase 1 — Infrastructure & Database (`FS-01`):** Add `supabase/supabase` under `infra/supabase/` via git submodule, create LAN overrides in `infra/supabase-override/`, and author initial PostgreSQL migrations (schema, ledger RPC, RLS). See [`infra/SUPABASE_SUBMODULE.md`](infra/SUPABASE_SUBMODULE.md).
2. **Phase 2 — Core Backend (`FS-02`):** Build the Rust Core Server (`server/`) connected to PostgreSQL via `sqlx`, exposing the workstation WebSocket gateway and the Cashier Control API. See [`architecture/SYSTEM_OVERVIEW.md`](architecture/SYSTEM_OVERVIEW.md).
3. **Phase 3 — Cashier Web App (`FS-03`):** Build the Next.js Cashier & Management application (`web/`) using Supabase Realtime and the Rust Control API to validate the end-to-end operational flow.
4. **Phase 4 — Workstation Agent (`FS-05`):** Implement the Windows C++20 Service & Lock Screen UI connecting to the workstation gateway built in Phase 2.
