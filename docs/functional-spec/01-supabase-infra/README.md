# FS-01: Supabase Self-Hosted Infrastructure & Initial Schema

## 1. Goals & Non-Goals

### Goals
- Pin the official `supabase/supabase` repository as an unmodified git submodule at `infra/supabase/` (`v1.26.08`).
- Isolate all LAN port restrictions, auth defaults, and helper scripts inside `infra/supabase-override/`.
- Provide one-command PowerShell scripts to generate secrets (`init-env.ps1`), launch (`up.ps1`), stop (`down.ps1`), and back up (`backup.ps1`) PostgreSQL.
- Establish the initial PostgreSQL migrations (`supabase/migrations/`) covering core tables, partial unique session indexes, `fn_apply_member_tx` ledger RPC, and RLS policies.

### Non-Goals
- Running custom virtual-disk/bootrom services inside Docker.
- Exposing PostgreSQL (`5432`) or Supabase Studio (`3000`) to cafe workstations.

---

## 2. Submodule & Docker Override Layout

- **Upstream submodule:** `infra/supabase/` pinned to release tag `v1.26.08` (`86854671`).
- **Override Compose:** [`infra/supabase-override/docker-compose.override.yml`](../../../infra/supabase-override/docker-compose.override.yml) binds `supavisor` (`5432`, `6543`) and `kong` HTTPS (`8443`) to `127.0.0.1`, keeping only Kong HTTP (`8000`) open on the LAN for the Cashier web app.
- **Environment generation:** [`infra/supabase-override/scripts/init-env.ps1`](../../../infra/supabase-override/scripts/init-env.ps1) generates local secrets and HS256-signed `ANON_KEY` / `SERVICE_ROLE_KEY` JWTs from [`.env.example`](../../../infra/supabase-override/.env.example).

---

## 3. Verification Checklist

- [x] `infra/supabase` added as a shallow git submodule at tag `v1.26.08`.
- [x] `infra/supabase-override/` override Compose, `.env.example`, and PowerShell scripts created.
- [x] `infra/supabase-override/.env` generated via `powershell -ExecutionPolicy Bypass -File .\infra\supabase-override\scripts\init-env.ps1` (gitignored).
- [ ] Docker Desktop (with WSL2 backend) installed and running on host.
- [ ] `powershell -ExecutionPolicy Bypass -File .\infra\supabase-override\scripts\up.ps1` brings all Supabase containers to `healthy`.
- [ ] Initial SQL migrations applied and verified via `psql` / `get_advisors`.
