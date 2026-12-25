-- 0003_machines_and_pricing.sql
-- Workstation groups, machines, private machine credentials, and hourly rate rules.

CREATE TABLE IF NOT EXISTS public.machine_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, code)
);

CREATE INDEX IF NOT EXISTS idx_machine_groups_branch_id
  ON public.machine_groups (branch_id);

CREATE TRIGGER trg_machine_groups_updated_at
  BEFORE UPDATE ON public.machine_groups
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.machine_groups(id) ON DELETE RESTRICT,
  code text NOT NULL,
  mac_address macaddr,
  hw_uuid text,
  local_ip inet,
  status text NOT NULL DEFAULT 'OFFLINE'
    CHECK (status IN ('OFFLINE', 'LOCKED', 'IN_USE', 'DISCONNECTED', 'MAINTENANCE')),
  agent_version text,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, code)
);

CREATE INDEX IF NOT EXISTS idx_machines_branch_status
  ON public.machines (branch_id, status);

CREATE INDEX IF NOT EXISTS idx_machines_group_id
  ON public.machines (group_id);

CREATE INDEX IF NOT EXISTS idx_machines_active_fleet
  ON public.machines (branch_id)
  WHERE status <> 'OFFLINE';

CREATE TRIGGER trg_machines_updated_at
  BEFORE UPDATE ON public.machines
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Isolated credentials table in private schema; never exposed via PostgREST or Realtime.
CREATE TABLE IF NOT EXISTS private.machine_credentials (
  machine_id uuid PRIMARY KEY REFERENCES public.machines(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  provisioned_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.rate_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.machine_groups(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_plans_group_active
  ON public.rate_plans (group_id, is_active);

CREATE TRIGGER trg_rate_plans_updated_at
  BEFORE UPDATE ON public.rate_plans
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.rate_rules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rate_plan_id uuid NOT NULL REFERENCES public.rate_plans(id) ON DELETE CASCADE,
  day_mask smallint NOT NULL DEFAULT 127 CHECK (day_mask BETWEEN 1 AND 127),
  start_time time NOT NULL,
  end_time time NOT NULL,
  price_per_hour_vnd bigint NOT NULL CHECK (price_per_hour_vnd >= 0),
  priority integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_rules_plan_priority
  ON public.rate_rules (rate_plan_id, priority DESC);
