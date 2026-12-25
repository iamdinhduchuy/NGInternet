-- 0002_venue_and_staff.sql
-- Branches, staff profiles, and cached RLS authorization helpers.

CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('admin', 'cashier')),
  display_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_staff_profiles_branch_id
  ON public.staff_profiles (branch_id);

CREATE TRIGGER trg_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Cached RLS helper: resolves current active staff member's branch_id.
-- Uses (select auth.uid()) so Postgres evaluates it once per statement.
CREATE OR REPLACE FUNCTION private.current_staff_branch()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT sp.branch_id
  FROM public.staff_profiles sp
  WHERE sp.user_id = (SELECT auth.uid())
    AND sp.is_active = true
  LIMIT 1;
$$;

-- Cached RLS helper: checks if caller holds an active admin role in app_metadata or staff_profiles.
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    WHERE sp.user_id = (SELECT auth.uid())
      AND sp.is_active = true
      AND sp.role = 'admin'
  )
  OR COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

REVOKE EXECUTE ON FUNCTION private.current_staff_branch() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;
