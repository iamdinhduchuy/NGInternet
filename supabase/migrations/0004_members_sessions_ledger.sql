-- 0004_members_sessions_ledger.sql
-- Members, isolated member credentials, sessions with partial unique indexes,
-- and the immutable wallet_transactions ledger.

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  username text NOT NULL,
  full_name text,
  phone text,
  tier text NOT NULL DEFAULT 'STANDARD' CHECK (tier IN ('STANDARD', 'VIP')),
  main_balance_vnd bigint NOT NULL DEFAULT 0 CHECK (main_balance_vnd >= 0),
  bonus_balance_vnd bigint NOT NULL DEFAULT 0 CHECK (bonus_balance_vnd >= 0),
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, username)
);

CREATE INDEX IF NOT EXISTS idx_members_branch_phone
  ON public.members (branch_id, phone);

CREATE TRIGGER trg_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Isolated credentials table in private schema; never exposed via PostgREST or Realtime.
CREATE TABLE IF NOT EXISTS private.member_credentials (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  machine_id uuid NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
  member_id uuid REFERENCES public.members(id) ON DELETE RESTRICT,
  session_type text NOT NULL CHECK (session_type IN ('PREPAID_MEMBER', 'POSTPAID_GUEST')),
  status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'PAUSED_OFFLINE', 'CLOSED')),
  hourly_rate_snapshot_vnd bigint NOT NULL CHECK (hourly_rate_snapshot_vnd >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  last_billed_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  total_charged_vnd bigint NOT NULL DEFAULT 0 CHECK (total_charged_vnd >= 0),
  opened_by uuid REFERENCES auth.users(id),
  closed_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_branch_status
  ON public.sessions (branch_id, status);

CREATE INDEX IF NOT EXISTS idx_sessions_member_id
  ON public.sessions (member_id)
  WHERE member_id IS NOT NULL;

-- Hard DB invariants: max 1 active session per workstation and per member.
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_session_machine
  ON public.sessions (machine_id)
  WHERE status IN ('ACTIVE', 'PAUSED_OFFLINE');

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_session_member
  ON public.sessions (member_id)
  WHERE status IN ('ACTIVE', 'PAUSED_OFFLINE') AND member_id IS NOT NULL;

CREATE TRIGGER trg_sessions_updated_at
  BEFORE UPDATE ON public.sessions
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Immutable wallet ledger: every balance mutation appends a row here.
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  session_id uuid REFERENCES public.sessions(id) ON DELETE RESTRICT,
  tx_type text NOT NULL
    CHECK (tx_type IN ('TOPUP', 'SESSION_CHARGE', 'FNB_PURCHASE', 'REFUND', 'ADJUSTMENT')),
  main_delta_vnd bigint NOT NULL,
  bonus_delta_vnd bigint NOT NULL DEFAULT 0,
  main_after_vnd bigint NOT NULL CHECK (main_after_vnd >= 0),
  bonus_after_vnd bigint NOT NULL CHECK (bonus_after_vnd >= 0),
  idempotency_key text NOT NULL UNIQUE,
  created_by uuid REFERENCES auth.users(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallet_transactions_member_created
  ON public.wallet_transactions (member_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wallet_transactions_branch_created
  ON public.wallet_transactions (branch_id, created_at DESC);
