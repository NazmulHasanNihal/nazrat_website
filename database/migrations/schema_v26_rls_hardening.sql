-- ============================================================================
-- schema_v26_rls_hardening.sql
-- Authoritative RLS for every admin-managed table.
-- Ensures public READ, admin-only WRITE, and customer-scoped writes where
-- appropriate. Paired with a real server-side /admin/* guard in middleware.ts.
-- Apply in Supabase SQL editor (or via migration runner).
-- ============================================================================

-- Helper already exists in schema_v9_02; re-create idempotently just in case.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 0 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Generic admin-write / public-read policy application
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'products', 'categories', 'coupons', 'orders', 'reviews',
    'posts', 'bundles', 'store_settings', 'profiles'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);

    -- Public read (safe for storefront)
    EXECUTE format(
      'DROP POLICY IF EXISTS "public_read_%I" ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY "public_read_%I" ON public.%I FOR SELECT USING (true);', t, t);

    -- Admin write (insert/update/delete)
    EXECUTE format(
      'DROP POLICY IF EXISTS "admin_write_%I" ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY "admin_write_%I" ON public.%I FOR ALL
       USING (public.is_admin()) WITH CHECK (public.is_admin());', t, t);
  END LOOP;
END $$;

-- Customers may update only their OWN profile (not elevate role)
DROP POLICY IF EXISTS "own_profile_update" ON public.profiles;
CREATE POLICY "own_profile_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role IS NOT DISTINCT FROM (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Orders: customers can read their own orders
DROP POLICY IF EXISTS "own_orders_read" ON public.orders;
CREATE POLICY "own_orders_read" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
