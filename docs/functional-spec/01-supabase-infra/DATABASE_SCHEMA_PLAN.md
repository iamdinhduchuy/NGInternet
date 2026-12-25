# FS-01 Addendum: Database Schema Architecture Plan

Detailed PostgreSQL schema, concurrency, and RLS blueprint for **NGInternet** (Supabase Self-Hosted, Postgres 17). Designed to satisfy ACID financial invariants, avoid B-tree fragmentation on high-volume ledgers, and enforce strict workstation isolation.

---

## 1. Design Standards & Best Practices

- **Primary Keys:**
  - Use `uuid DEFAULT gen_random_uuid()` for low-churn domain entities (`branches`, `machine_groups`, `machines`, `members`, `sessions`, `products`, `shifts`).
  - Use `bigint GENERATED ALWAYS AS IDENTITY` for high-volume append-only tables (`wallet_transactions`, `order_items`, `audit_logs`, `session_events`) to preserve sequential index locality and avoid random UUIDv4 page splits.
- **Currency (VND):** Always `bigint` (exact integer VNĐ). Enforce `CHECK (amount >= 0)` where negative values are invalid.
- **Timestamps:** Always `timestamptz` with `DEFAULT now()` in UTC.
- **Status Enums:** Prefer `text` + explicit `CHECK (status IN (...))` constraints over Postgres `ENUM` types so future status additions do not require `ALTER TYPE` lock workarounds in transactional migrations.
- **Credential Separation:** Store sensitive hashes (`members.password_hash`, `machines.token_hash`) inside a non-exposed `private` schema (`private.member_credentials`, `private.machine_credentials`) so `PostgREST` and `Supabase Realtime` can never leak them to browser clients.

---

## 2. Entity-Relationship Model

```mermaid
erDiagram
    branches ||--o{ staff_profiles : employs
    branches ||--o{ machine_groups : owns
    branches ||--o{ machines : contains
    branches ||--o{ members : registers
    branches ||--o{ sessions : records
    branches ||--o{ products : stocks
    branches ||--o{ shifts : tracks

    machine_groups ||--o{ machines : classifies
    machine_groups ||--o{ rate_plans : prices
    rate_plans ||--o{ rate_rules : defines

    machines ||--o{ sessions : hosts
    members ||--o{ sessions : plays
    members ||--|| member_credentials : secures
    machines ||--|| machine_credentials : authenticates

    members ||--o{ wallet_transactions : owns
    sessions ||--o{ wallet_transactions : generates
    sessions ||--o{ orders : places
    orders ||--o{ order_items : contains
    products ||--o{ order_items : referenced_in
    staff_profiles ||--o{ shifts : operates
```

---

## 3. Table Specifications

### 3.1 Venue & Staff
- **`public.branches`**: `id (uuid PK)`, `code (text UNIQUE)`, `name (text)`, `timezone (text DEFAULT 'Asia/Ho_Chi_Minh')`, `address (text)`, `created_at`, `updated_at`.
- **`public.staff_profiles`**: `user_id (uuid PK REFERENCES auth.users(id) ON DELETE CASCADE)`, `branch_id (uuid NOT NULL REFERENCES branches(id))`, `role (text CHECK IN ('admin','cashier'))`, `display_name (text)`, `is_active (boolean DEFAULT true)`, `created_at`, `updated_at`.

### 3.2 Fleet & Pricing
- **`public.machine_groups`**: `id (uuid PK)`, `branch_id (uuid NOT NULL)`, `name (text)`, `code (text)`, `sort_order (int DEFAULT 0)`, `UNIQUE (branch_id, code)`.
- **`public.machines`**: `id (uuid PK)`, `branch_id (uuid NOT NULL)`, `group_id (uuid NOT NULL REFERENCES machine_groups(id))`, `code (text)` (`MAY-01`), `mac_address (macaddr)`, `hw_uuid (text)`, `local_ip (inet)`, `status (text CHECK IN ('OFFLINE','LOCKED','IN_USE','DISCONNECTED','MAINTENANCE'))`, `agent_version (text)`, `last_seen_at (timestamptz)`, `UNIQUE (branch_id, code)`.
- **`private.machine_credentials`**: `machine_id (uuid PK REFERENCES public.machines(id) ON DELETE CASCADE)`, `token_hash (text NOT NULL)`, `provisioned_at (timestamptz DEFAULT now())`, `rotated_at (timestamptz)`.
- **`public.rate_plans`** & **`public.rate_rules`**:
  - `rate_plans`: `id (uuid PK)`, `branch_id`, `group_id`, `name`, `is_default (boolean)`, `is_active (boolean)`.
  - `rate_rules`: `id (bigint GENERATED ALWAYS AS IDENTITY PK)`, `rate_plan_id (uuid REFERENCES rate_plans(id) ON DELETE CASCADE)`, `day_mask (smallint DEFAULT 127)` (bitmask Mon–Sun), `start_time (time)`, `end_time (time)`, `price_per_hour_vnd (bigint CHECK >= 0)`, `priority (int DEFAULT 0)`.

### 3.3 Members, Sessions & Immutable Ledger
- **`public.members`**: `id (uuid PK)`, `branch_id (uuid NOT NULL)`, `username (text NOT NULL)`, `full_name (text)`, `phone (text)`, `tier (text DEFAULT 'STANDARD' CHECK IN ('STANDARD','VIP'))`, `main_balance_vnd (bigint NOT NULL DEFAULT 0 CHECK >= 0)`, `bonus_balance_vnd (bigint NOT NULL DEFAULT 0 CHECK >= 0)`, `is_locked (boolean DEFAULT false)`, `created_at`, `updated_at`, `UNIQUE (branch_id, username)`.
- **`private.member_credentials`**: `member_id (uuid PK REFERENCES public.members(id) ON DELETE CASCADE)`, `password_hash (text NOT NULL)`, `updated_at (timestamptz DEFAULT now())`.
- **`public.sessions`**:
  - `id (uuid PK)`, `branch_id`, `machine_id (uuid NOT NULL REFERENCES machines(id))`, `member_id (uuid NULL REFERENCES members(id))`, `session_type (text CHECK IN ('PREPAID_MEMBER','POSTPAID_GUEST'))`, `status (text CHECK IN ('ACTIVE','PAUSED_OFFLINE','CLOSED'))`, `hourly_rate_snapshot_vnd (bigint NOT NULL)`, `started_at (timestamptz DEFAULT now())`, `last_billed_at (timestamptz DEFAULT now())`, `ended_at (timestamptz)`, `total_charged_vnd (bigint DEFAULT 0 CHECK >= 0)`, `opened_by (uuid REFERENCES auth.users(id))`, `closed_reason (text)`.
  - **Partial Unique Indexes (Hard DB Invariants):**
    - `uq_active_session_machine` ON `sessions(machine_id) WHERE status IN ('ACTIVE','PAUSED_OFFLINE')`
    - `uq_active_session_member` ON `sessions(member_id) WHERE status IN ('ACTIVE','PAUSED_OFFLINE') AND member_id IS NOT NULL`
- **`public.wallet_transactions`** (Immutable Ledger):
  - `id (bigint GENERATED ALWAYS AS IDENTITY PK)`, `branch_id (uuid NOT NULL)`, `member_id (uuid NOT NULL REFERENCES members(id))`, `session_id (uuid NULL REFERENCES sessions(id))`, `tx_type (text CHECK IN ('TOPUP','SESSION_CHARGE','FNB_PURCHASE','REFUND','ADJUSTMENT'))`, `main_delta_vnd (bigint NOT NULL)`, `bonus_delta_vnd (bigint NOT NULL DEFAULT 0)`, `main_after_vnd (bigint NOT NULL CHECK >= 0)`, `bonus_after_vnd (bigint NOT NULL CHECK >= 0)`, `idempotency_key (text NOT NULL UNIQUE)`, `created_by (uuid REFERENCES auth.users(id))`, `note (text)`, `created_at (timestamptz DEFAULT now())`.

### 3.4 F&B POS, Shifts & Audit
- **`public.products`**: `id (uuid PK)`, `branch_id`, `name`, `category (text CHECK IN ('FOOD','DRINK','COMBO','OTHER'))`, `price_vnd (bigint CHECK >= 0)`, `stock_qty (int DEFAULT 0 CHECK >= 0)`, `image_path (text)`, `is_available (boolean DEFAULT true)`.
- **`public.orders`** & **`public.order_items`**:
  - `orders`: `id (uuid PK)`, `branch_id`, `machine_id (uuid NULL)`, `session_id (uuid NULL)`, `member_id (uuid NULL)`, `payment_method (text CHECK IN ('WALLET','CASH','SESSION_TAB'))`, `status (text CHECK IN ('PENDING','PREPARING','DELIVERED','CANCELLED'))`, `total_vnd (bigint CHECK >= 0)`, `idempotency_key (text UNIQUE)`, `handled_by (uuid)`, `created_at`, `updated_at`.
  - `order_items`: `id (bigint GENERATED ALWAYS AS IDENTITY PK)`, `order_id (uuid REFERENCES orders(id) ON DELETE CASCADE)`, `product_id (uuid REFERENCES products(id))`, `qty (int CHECK > 0)`, `unit_price_vnd (bigint CHECK >= 0)`.
- **`public.shifts`**: `id (uuid PK)`, `branch_id`, `cashier_id (uuid REFERENCES auth.users(id))`, `status (text CHECK IN ('OPEN','CLOSED'))`, `opened_at`, `closed_at`, `opening_cash_vnd (bigint CHECK >= 0)`, `expected_cash_vnd (bigint DEFAULT 0)`, `actual_cash_vnd (bigint)`, `note (text)`.
  - Partial unique index: `uq_open_shift_cashier` ON `shifts(branch_id, cashier_id) WHERE status = 'OPEN'`.
- **`public.audit_logs`**: `id (bigint GENERATED ALWAYS AS IDENTITY PK)`, `branch_id`, `actor_id (uuid)`, `action (text)`, `target_type (text)`, `target_id (text)`, `metadata (jsonb DEFAULT '{}')`, `created_at (timestamptz DEFAULT now())`.

---

## 4. Transactional RPCs & Deadlock Prevention

All balance and session-transfer mutations run inside PostgreSQL functions called exclusively by the **Rust Core Server** (never directly by browsers or workstations):

1. **`private.fn_apply_member_tx(p_member_id, p_session_id, p_tx_type, p_main_delta, p_bonus_delta, p_idempotency_key, p_actor_id, p_note)`**
   - Returns existing `wallet_transactions` row immediately if `idempotency_key` already exists.
   - Acquires `SELECT main_balance_vnd, bonus_balance_vnd FROM public.members WHERE id = p_member_id FOR UPDATE`.
   - For charges: deducts `bonus_balance_vnd` first, then `main_balance_vnd` (or uses explicit delta split), rejecting overdrafts.
   - Inserts into `wallet_transactions` and updates `members` atomically.
2. **`private.fn_transfer_session(p_session_id, p_target_machine_id, p_actor_id)`**
   - Acquires `SELECT id, status FROM public.machines WHERE id IN (v_source_machine_id, p_target_machine_id) ORDER BY id FOR UPDATE` (consistent ID order eliminates deadlocks when two cashiers transfer concurrently).
   - Verifies target machine is `LOCKED` and idle, settles accrued charge up to `now()`, moves `sessions.machine_id`, and flips statuses atomically.

---

## 5. RLS Performance & Realtime Scope

- **Private RLS helpers** (`SET search_path = ''`, revoked from `PUBLIC, anon, authenticated`):
  - `private.current_staff_branch()` using `(select auth.uid())` so Postgres caches it once per query instead of per row.
  - `private.is_admin()` checking `staff_profiles.role = 'admin' AND is_active` for `(select auth.uid())`.
- **Table policies:**
  - `TO authenticated` only (`anon` gets zero access to all cafe tables).
  - Read access (`SELECT`) scoped to `branch_id = (select private.current_staff_branch())`.
  - Direct `INSERT`/`UPDATE`/`DELETE` revoked on `wallet_transactions`, `sessions`, and `members` balance columns so financial state can only change via Rust Core Server.
- **Realtime publication (`supabase_realtime`):**
  - Enabled strictly for `public.machines`, `public.sessions`, `public.orders`, and `public.shifts` so the Next.js Cashier UI updates live without polling.

---

## 6. Planned Migration Sequence (`supabase/migrations/`)

1. `0001_schemas_and_helpers.sql` — `private` schema, `updated_at` trigger function.
2. `0002_venue_and_staff.sql` — `branches`, `staff_profiles`, RLS helper functions.
3. `0003_machines_and_pricing.sql` — `machine_groups`, `machines`, `private.machine_credentials`, `rate_plans`, `rate_rules`.
4. `0004_members_sessions_ledger.sql` — `members`, `private.member_credentials`, `sessions` (+ partial unique indexes), `wallet_transactions`.
5. `0005_fnb_shifts_audit.sql` — `products`, `orders`, `order_items`, `shifts`, `audit_logs`.
6. `0006_rls_and_grants.sql` — Enable RLS on all `public` tables, create indexed policies, lock down privileges, configure `supabase_realtime`.
7. `0007_transactional_rpcs.sql` — `fn_apply_member_tx`, `fn_transfer_session`, `fn_place_fnb_order`.
8. `supabase/seed.sql` — Local development seed (1 branch, 2 machine groups, 10 sample machines, default rate rules, sample F&B products).
