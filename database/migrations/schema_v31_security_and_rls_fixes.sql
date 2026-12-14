-- ============================================================================
-- schema_v31_security_and_rls_fixes.sql
-- Non-destructive RLS lockdown & composite query-acceleration indexes.
-- Apply in Supabase SQL Editor AFTER schema_v30_erp_hub.sql.
-- ============================================================================

-- 1. Remove overly permissive SELECT USING (true) policies left by schema_v26
-- on customer-private tables (orders, profiles).
DROP POLICY IF EXISTS "public_read_orders" ON public.orders;
DROP POLICY IF EXISTS "public_read_profiles" ON public.profiles;

-- Ensure users can read only their own profile (and admins can read all).
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "own_profile_read" ON public.profiles;
CREATE POLICY "own_profile_read" ON public.profiles
  FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

-- Ensure users can read only their own orders (and admins/staff can read all).
DROP POLICY IF EXISTS "own_orders_read" ON public.orders;
CREATE POLICY "own_orders_read" ON public.orders
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

-- 2. Composite performance indexes for hot storefront, account, and admin paths
CREATE INDEX IF NOT EXISTS idx_orders_user_created
  ON public.orders (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_is_new_created
  ON public.products (is_new, created_at DESC)
  WHERE is_new = TRUE;

CREATE INDEX IF NOT EXISTS idx_coupons_is_active
  ON public.coupons (is_active)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_seo_metadata_path
  ON public.seo_metadata (path);
