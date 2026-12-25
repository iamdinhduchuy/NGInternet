# 🗄️ Database Design (PostgreSQL / Supabase)

Database architecture for **NGInternet**, enforcing strict financial integrity (ACID transactions, immutable ledger) and PostgreSQL query performance.

---

## 1. Mandatory Column Type Conventions

- **Currency (VND):** Always use `bigint` (exact integer VNĐ, e.g., `50000`). Never use `float`, `real`, or `double precision`.
- **Timestamps:** Always use `timestamptz` (stored in UTC; rendered in local cafe timezone such as `+07:00` in UI).
- **Primary Keys:** Use `uuid` (`gen_random_uuid()`) for domain entities (`branches`, `machines`, `members`, `sessions`) and `bigint GENERATED ALWAYS AS IDENTITY` for high-volume append-only tables (`wallet_transactions`, `order_items`, `audit_logs`) to avoid index fragmentation.
- **Credentials Isolation:** Store sensitive hashes (`password_hash`, `token_hash`) in an unexposed `private` schema (`private.member_credentials`, `private.machine_credentials`) rather than `public` tables.

> For the full migration-ready blueprint, see [`DATABASE_SCHEMA_PLAN.md`](../functional-spec/01-supabase-infra/DATABASE_SCHEMA_PLAN.md).

---

## 2. Core Tables

| Domain | Table | Description |
|---|---|---|
| **Venue & Fleet** | `branches` | Cafe locations (included from day one to avoid painful multi-branch migrations later). |
| | `machine_groups` | Workstation tiers (`Standard`, `VIP`, `Tournament`, `Stream`) linked to default rate plans. |
| | `machines` | Workstations: `code` (`MAY-01`), `mac_address`, `hw_uuid`, `token_hash`, `status`, `last_seen_at`. |
| **Pricing** | `rate_plans` | Hourly pricing rules by machine group, day of week, and time window (`start_time`–`end_time`, `price_per_hour_vnd`). |
| **Members & Wallets** | `members` | `username`, `password_hash`, `main_balance_vnd`, `bonus_balance_vnd`, `tier`, `is_locked`. |
| | `wallet_transactions` | **Immutable Ledger:** every balance mutation MUST append a row here. |
| **Sessions** | `sessions` | `machine_id`, `member_id` (nullable for postpaid guests), `session_type`, `status`, `started_at`, `last_billed_at`, `ended_at`, `total_charged_vnd`. |
| **F&B & Shifts** | `products` | Food & beverage catalog with `price_vnd` and `stock_qty`. |
| | `orders` & `order_items` | Orders placed from workstations or cashier (`PENDING` → `PREPARING` → `DELIVERED`). |
| | `shifts` | Cashier shift reconciliation (`opening_cash_vnd`, `expected_cash_vnd`, `actual_cash_vnd`). |

---

## 3. Database-Level Invariants

### Preventing Duplicate Sessions via Partial Unique Indexes
Never rely solely on application-level checks; enforce session uniqueness in PostgreSQL:

```sql
-- At most one ACTIVE session per workstation
CREATE UNIQUE INDEX uq_active_session_machine
  ON public.sessions (machine_id)
  WHERE status = 'ACTIVE';

-- At most one ACTIVE session per member across the entire cafe
CREATE UNIQUE INDEX uq_active_session_member
  ON public.sessions (member_id)
  WHERE status = 'ACTIVE' AND member_id IS NOT NULL;
```

### Immutable Ledger (`wallet_transactions`) & Concurrency Safety
All top-ups, session charges, F&B purchases, and refunds must run through a single transactional PostgreSQL function (e.g., `fn_apply_member_tx`):
1. Check `idempotency_key` (`UNIQUE`): if already processed (e.g., network retry), return the existing transaction result instead of applying it twice.
2. Lock the member row before reading balances:
   ```sql
   SELECT main_balance_vnd, bonus_balance_vnd
   FROM public.members
   WHERE id = p_member_id
   FOR UPDATE;
   ```
3. Enforce business rules (e.g., deduct `bonus_balance_vnd` before `main_balance_vnd`; reject negative balances for prepaid members).
4. `INSERT` the ledger entry into `wallet_transactions` (recording `main_after_vnd`, `bonus_after_vnd`) and `UPDATE` `members` atomically.

---

## 4. Essential Performance Indexes

- Explicit B-tree indexes on all foreign keys (`sessions(machine_id)`, `sessions(member_id)`, `wallet_transactions(member_id, created_at DESC)`, `orders(branch_id, status)`).
- Partial indexes for hot real-time queries: `machines(branch_id) WHERE status <> 'OFFLINE'` and `orders(branch_id) WHERE status IN ('PENDING', 'PREPARING')`.
