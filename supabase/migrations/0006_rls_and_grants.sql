-- 0006_rls_and_grants.sql
-- Enable RLS on every public table, restrict direct balance writes,
-- and configure Supabase Realtime publications.

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machine_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Revoke direct write access from anon/authenticated on financial & session tables;
-- mutations must flow through the Rust Core Server / locked-down transactional RPCs.
REVOKE INSERT, UPDATE, DELETE ON public.wallet_transactions FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sessions FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.members FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.shifts FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.orders FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.order_items FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

-- Read policies scoped by authenticated staff branch_id.
CREATE POLICY staff_read_branches ON public.branches
  FOR SELECT TO authenticated
  USING (id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_profiles ON public.staff_profiles
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_machine_groups ON public.machine_groups
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY admin_write_machine_groups ON public.machine_groups
  FOR ALL TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()))
  WITH CHECK (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()));

CREATE POLICY staff_read_machines ON public.machines
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_rate_plans ON public.rate_plans
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY admin_write_rate_plans ON public.rate_plans
  FOR ALL TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()))
  WITH CHECK (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()));

CREATE POLICY staff_read_rate_rules ON public.rate_rules
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.rate_plans rp
      WHERE rp.id = rate_plan_id
        AND rp.branch_id = (SELECT private.current_staff_branch())
    )
  );

CREATE POLICY staff_read_members ON public.members
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_sessions ON public.sessions
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_wallet_transactions ON public.wallet_transactions
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_products ON public.products
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY admin_write_products ON public.products
  FOR ALL TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()))
  WITH CHECK (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()));

CREATE POLICY staff_read_orders ON public.orders
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY staff_read_order_items ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.branch_id = (SELECT private.current_staff_branch())
    )
  );

CREATE POLICY staff_read_shifts ON public.shifts
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()));

CREATE POLICY admin_read_audit_logs ON public.audit_logs
  FOR SELECT TO authenticated
  USING (branch_id = (SELECT private.current_staff_branch()) AND (SELECT private.is_admin()));

-- Enable Supabase Realtime strictly on operational floor tables.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.machines, public.sessions, public.orders, public.shifts;
  END IF;
END $$;
