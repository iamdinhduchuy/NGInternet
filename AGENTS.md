# Repository Guidelines

## Project Structure & Module Organization

**NGInternet** is an internet-cafe (cybercafe) billing and operations system built **without** a custom virtual-disk/bootrom server (workstations use local SSDs or third-party diskless tools). The repository follows a modular layout:

- `infra/supabase/`: Official `supabase/supabase` git submodule (unmodified upstream) plus `infra/supabase-override/` for NGInternet's self-hosted Docker Compose overrides, `.env.example`, and backup scripts.
- `supabase/migrations/`: Declarative/imperative PostgreSQL migrations, RLS policies, indexes, and transactional RPC functions (`fn_apply_member_tx`, etc.).
- `server/` (planned): Rust workspace (`crates/protocol`, `crates/core-server`) running the stateful LAN Core Server (`tokio`, `axum`, `sqlx`) for workstation WebSockets, heartbeat watchdog, tick-based billing engine, Wake-on-LAN, and OTA distribution.
- `web/` (planned): Next.js (TypeScript) Cashier & Management web application connecting to Supabase Auth/Realtime and the Rust Core Server control API.
- `client/` (planned): Windows C++20 workstation agent (Windows Service + lock screen UI) communicating exclusively with the Rust Core Server over LAN TLS/WebSocket.
- `docs/`: Split, role-based documentation hub (`architecture/`, `infra/`, `api/`, `functional-spec/`, `operator/`).

## Build, Test, and Development Commands

> Commands below reflect the planned workspace layout; check each module's `README.md` as it is scaffolded.

- **Supabase Self-Host (LAN Docker):**
  - Initialize submodule: `git submodule update --init --recursive`
  - Start stack with overrides: `docker compose -f infra/supabase/docker/docker-compose.yml -f infra/supabase-override/docker-compose.override.yml up -d`
- **Rust Core Server (`server/`):**
  - Check & build: `cargo check --workspace` / `cargo build --release`
  - Run tests: `cargo test --workspace`
  - Format & lint: `cargo fmt --check` and `cargo clippy --workspace --all-targets -- -D warnings`
- **Next.js Cashier App (`web/`):**
  - Install & dev: `npm ci` then `npm run dev`
  - Verify: `npm run lint`, `npm run typecheck`, `npm run build`
- **C++ Workstation Agent (`client/`, future phase):**
  - Configure & build with CMake/MSVC/vcpkg; format with `clang-format -i --style=file`.

## Protected Architecture Invariants & Security Rules

1. **No Virtual Disk / Bootrom Scope:** Do not add PXE, TFTP, iSCSI, NBD, or block-level disk streaming logic into this repository. Workstation OS/game storage is handled locally or by external tools.
2. **Workstation Isolation:** The C++ workstation agent (`client/`) MUST NEVER connect directly to PostgreSQL, PostgREST, or hold the Supabase `service_role` key. All workstation auth, billing ticks, and commands go through the Rust Core Server.
3. **Immutable Wallet Ledger:** Never mutate `members.main_balance_vnd` or `members.bonus_balance_vnd` directly via ad-hoc `UPDATE` statements from clients or Next.js. All balance changes MUST execute inside a PostgreSQL transaction (`SELECT ... FOR UPDATE` + `idempotency_key`) that appends an immutable row to `wallet_transactions`.
4. **Row-Level Security (RLS):** Every table in the exposed `public` schema MUST have RLS enabled. Authorization claims belong in `app_metadata` (never `user_metadata`).
5. **Untouched Upstream Submodule:** Never edit tracked files inside `infra/supabase/`. Place all environment overrides, custom Kong/Postgres configs, and startup scripts in `infra/supabase-override/`.
6. **Secret Hygiene:** Never commit `.env`, `service_role` keys, JWT secrets, Postgres passwords, or machine provisioning private keys. Only commit `.env.example` templates.

## Coding Style & Naming Conventions

Follow [`.github/CODING_CONVENTION.md`](.github/CODING_CONVENTION.md):
- **Rust:** Standard `rustfmt` and strict `clippy` (no `.unwrap()` / `.expect()` on untrusted network or DB paths).
- **TypeScript / Next.js:** Two-space indentation, single quotes, strict TypeScript (`noImplicitAny`), PascalCase components, `use...` hooks.
- **SQL:** `snake_case` identifiers, `bigint` for VND currency amounts (never floats), `timestamptz` for timestamps, explicit indexes on foreign keys and partial unique indexes for active sessions.
- **C++ (future):** Format with [`.clang-format`](.clang-format) (Google-based style, 2-space indent, attached braces, left pointer alignment).

## Testing Guidelines

- **Database / Billing:** Prioritize unit and integration tests for concurrent wallet transactions (double-spend prevention), session state transitions (`ACTIVE` -> `CLOSED`), and startup recovery after simulated server crashes.
- **Rust / Next.js:** Add tests alongside modules (`#[cfg(test)]` / `tests/` in Rust; Vitest/Playwright in `web/`).

## Commit & Pull Request Guidelines

Follow [`.github/COMMIT_CONVENTION.md`](.github/COMMIT_CONVENTION.md):
- Format: `<prefix>(<scope>): <title>` (keep title <= 72 chars).
- Keep documentation updated in `docs/` whenever architecture, schema, or API contracts change.
- Do **not** add `Co-Authored-By:` or AI attribution trailers to commits.
