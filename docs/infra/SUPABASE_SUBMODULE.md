# 📦 Supabase Self-Hosted via Git Submodule

This guide defines how **Supabase Self-Hosted** is integrated into **NGInternet** using a `git submodule`, allowing clean upstream upgrades while keeping all cafe-specific configuration and runtime data isolated.

---

## 1. Directory Layout

```text
NGInternet/
├── infra/
│   ├── supabase/                  # Git submodule pointing to official supabase/supabase (UNMODIFIED)
│   └── supabase-override/         # NGInternet-specific overrides
│       ├── docker-compose.override.yml
│       ├── .env.example           # Committed environment template
│       ├── .env                   # Real secrets (gitignored)
│       ├── kong/                  # Optional custom Kong routes / rate limits
│       └── scripts/               # Start, stop, and pg_dump backup scripts
└── supabase/
    └── migrations/                # NGInternet PostgreSQL migrations
```

### Mandatory Rules
1. **Never modify files inside `infra/supabase/`:** Keep the upstream submodule clean. All port bindings, memory limits, volume paths, and network tweaks belong in `infra/supabase-override/docker-compose.override.yml`.
2. **Pin to a stable release tag:** Do not track a moving branch; checkout a specific `supabase/supabase` release tag for reproducible deployments.
3. **Never commit secrets:** `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, and `DASHBOARD_PASSWORD` must only live in `infra/supabase-override/.env` (excluded by `.gitignore`).

---

## 2. Submodule Setup & Startup Workflow

### Step 1: Add the Submodule
```bash
git submodule add --depth 1 https://github.com/supabase/supabase.git infra/supabase
```
*(After adding, pin to a stable release tag; optionally configure `sparse-checkout` to keep only `docker/` if a smaller working tree is desired.)*

### Step 2: Prepare Override Configs
- Copy `infra/supabase/docker/.env.example` to `infra/supabase-override/.env.example` with LAN-appropriate defaults.
- Generate strong passwords and JWT secrets in `infra/supabase-override/.env`.
- In `docker-compose.override.yml`:
  - Bind PostgreSQL (`5432`) strictly to `127.0.0.1` or the internal Docker network shared with the **Rust Core Server** so workstations cannot reach the database directly.
  - Expose Kong API Gateway (`8000`) on the LAN for the Next.js Cashier App (Auth, PostgREST, Realtime).
  - Restrict Supabase Studio (`3000`) to `127.0.0.1` or an admin-only VPN/SSH tunnel.

### Step 3: Start the Stack
```bash
docker compose \
  --env-file infra/supabase-override/.env \
  -f infra/supabase/docker/docker-compose.yml \
  -f infra/supabase-override/docker-compose.override.yml \
  up -d
```

---

## 3. Backup & Disaster Recovery Strategy

On-premise self-hosting requires protecting member wallet balances against host SSD failure:
- **Automated daily backups:** Run a scheduled `pg_dump -Fc` job outputting compressed dumps to `backups/` (gitignored) and syncing copies to a secondary drive, NAS, or off-site cloud storage.
- **Monthly restore drills:** Periodically test restoring the latest `.dump` into an isolated Postgres container to verify backup integrity.
