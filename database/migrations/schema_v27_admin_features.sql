-- ============================================================================
-- schema_v27_admin_features.sql
-- New DB-backed tables so the admin gets FULL control over every feature.
-- Apply in Supabase SQL editor. Each table has RLS: public read where the
-- storefront consumes it, admin-only write.
-- ============================================================================

-- 1) Loyalty tiers (replaces hardcoded TIERS in UserDashboard)
CREATE TABLE IF NOT EXISTS public.loyalty_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  min_points integer NOT NULL DEFAULT 0,
  perks jsonb DEFAULT '[]'::jsonb,
  badge_color text DEFAULT '#C29B4A',
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.loyalty_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_loyalty_tiers" ON public.loyalty_tiers;
CREATE POLICY "public_read_loyalty_tiers" ON public.loyalty_tiers FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_loyalty_tiers" ON public.loyalty_tiers;
CREATE POLICY "admin_write_loyalty_tiers" ON public.loyalty_tiers FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 2) Curated collections (replaces hardcoded collectionsData.ts)
CREATE TABLE IF NOT EXISTS public.collections (
  slug text PRIMARY KEY,
  title text NOT NULL,
  description text,
  image_url text,
  product_ids text[] DEFAULT '{}',
  is_featured boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_collections" ON public.collections;
CREATE POLICY "public_read_collections" ON public.collections FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_collections" ON public.collections;
CREATE POLICY "admin_write_collections" ON public.collections FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3) Currency exchange rates
CREATE TABLE IF NOT EXISTS public.currency_rates (
  code text PRIMARY KEY,           -- USD, GBP, AED
  symbol text NOT NULL,            -- ৳, $, £, د.إ
  rate_to_bdt numeric NOT NULL,    -- 1 unit -> BDT
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.currency_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_currency_rates" ON public.currency_rates;
CREATE POLICY "public_read_currency_rates" ON public.currency_rates FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_currency_rates" ON public.currency_rates;
CREATE POLICY "admin_write_currency_rates" ON public.currency_rates FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4) Shoppable feed
CREATE TABLE IF NOT EXISTS public.shoppable_feed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  product_ids text[] DEFAULT '{}',
  image_url text,
  active boolean DEFAULT true,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.shoppable_feed ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_shoppable_feed" ON public.shoppable_feed;
CREATE POLICY "public_read_shoppable_feed" ON public.shoppable_feed FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_shoppable_feed" ON public.shoppable_feed;
CREATE POLICY "admin_write_shoppable_feed" ON public.shoppable_feed FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5) Styled by you (UGC gallery)
CREATE TABLE IF NOT EXISTS public.styled_by_you (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  product_ids text[] DEFAULT '{}',
  image_url text,
  active boolean DEFAULT true,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.styled_by_you ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_styled_by_you" ON public.styled_by_you;
CREATE POLICY "public_read_styled_by_you" ON public.styled_by_you FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_styled_by_you" ON public.styled_by_you;
CREATE POLICY "admin_write_styled_by_you" ON public.styled_by_you FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6) Size calculator config (per category)
CREATE TABLE IF NOT EXISTS public.size_calculator_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  measurements jsonb DEFAULT '[]'::jsonb,
  size_chart jsonb DEFAULT '[]'::jsonb,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.size_calculator_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_size_calculator_config" ON public.size_calculator_config;
CREATE POLICY "public_read_size_calculator_config" ON public.size_calculator_config FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_size_calculator_config" ON public.size_calculator_config;
CREATE POLICY "admin_write_size_calculator_config" ON public.size_calculator_config FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 7) Wishlists (persisted, customer-scoped)
CREATE TABLE IF NOT EXISTS public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, product_id)
);
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_wishlists_read" ON public.wishlists;
CREATE POLICY "own_wishlists_read" ON public.wishlists FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "own_wishlists_write" ON public.wishlists;
CREATE POLICY "own_wishlists_write" ON public.wishlists FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
