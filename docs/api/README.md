# 📡 API & Protocol Reference

Specifications for all internal LAN network contracts in **NGInternet**.

## 🗺️ Default LAN Port Map

| Source | Target | Protocol | Purpose | Detailed Spec |
|---|---|---|---|---|
| **Next.js App** | **Supabase Kong (`:8000`)** | HTTPS / WSS | Staff Auth (GoTrue), reads (PostgREST), live UI updates (Realtime) | [`DATABASE_DESIGN.md`](../architecture/DATABASE_DESIGN.md) |
| **Next.js App** | **Rust Core (`:8080`)** | HTTP REST / WS | Machine control (WOL, Lock/Unlock), top-ups, sessions, F&B | [**`RUST_SERVER_API.md`**](RUST_SERVER_API.md) |
| **C++ Agent** | **Rust Core (`:9001`)** | WebSocket (TLS) | Member login, heartbeats, lock/unlock commands, F&B orders | [**`WORKSTATION_PROTOCOL.md`**](WORKSTATION_PROTOCOL.md) |
| **Rust Core** | **Workstations** | UDP (`:9`) | Wake-on-LAN Magic Packet broadcast | [`SYSTEM_OVERVIEW.md`](../architecture/SYSTEM_OVERVIEW.md) |

> **Security note:** PostgreSQL (`5432`) and Supabase Studio (`3000`) must stay bound to localhost / internal admin networks and never be exposed to the workstation VLAN/subnet.
