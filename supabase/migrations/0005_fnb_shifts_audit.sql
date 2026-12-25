-- 0005_fnb_shifts_audit.sql
-- F&B products, orders, order items, cashier shifts, and audit logs.

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('FOOD', 'DRINK', 'COMBO', 'OTHER')),
  price_vnd bigint NOT NULL CHECK (price_vnd >= 0),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  image_path text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_branch_available
  ON public.products (branch_id, is_available, category);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  machine_id uuid REFERENCES public.machines(id) ON DELETE RESTRICT,
  session_id uuid REFERENCES public.sessions(id) ON DELETE RESTRICT,
  member_id uuid REFERENCES public.members(id) ON DELETE RESTRICT,
  payment_method text NOT NULL CHECK (payment_method IN ('WALLET', 'CASH', 'SESSION_TAB')),
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PREPARING', 'DELIVERED', 'CANCELLED')),
  total_vnd bigint NOT NULL CHECK (total_vnd >= 0),
  idempotency_key text UNIQUE,
  handled_by uuid REFERENCES auth.users(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_branch_created
  ON public.orders (branch_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_active_queue
  ON public.orders (branch_id, created_at ASC)
  WHERE status IN ('PENDING', 'PREPARING');

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name_snapshot text NOT NULL,
  qty integer NOT NULL CHECK (qty > 0),
  unit_price_vnd bigint NOT NULL CHECK (unit_price_vnd >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

CREATE TABLE IF NOT EXISTS public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  cashier_id uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  opening_cash_vnd bigint NOT NULL DEFAULT 0 CHECK (opening_cash_vnd >= 0),
  expected_cash_vnd bigint NOT NULL DEFAULT 0 CHECK (expected_cash_vnd >= 0),
  actual_cash_vnd bigint CHECK (actual_cash_vnd >= 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_open_shift_cashier
  ON public.shifts (branch_id, cashier_id)
  WHERE status = 'OPEN';

CREATE INDEX IF NOT EXISTS idx_shifts_branch_opened
  ON public.shifts (branch_id, opened_at DESC);

CREATE TRIGGER trg_shifts_updated_at
  BEFORE UPDATE ON public.shifts
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id),
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_branch_created
  ON public.audit_logs (branch_id, created_at DESC);
