-- ============================================================================
-- supabase/schema_v30_telemetry.sql
-- Part 1.1 & 2.1: Silent First-Party Telemetry & Dynamic Merchandising Score
-- Strict RLS: Public SELECT blocked; inserts performed server-side via
-- /api/telemetry (service_role). Admin role has full read visibility.
-- ============================================================================

-- 1. Anonymous Profiles (Identity Stitching Ready)
CREATE TABLE IF NOT EXISTS public.anonymous_profiles (
  id TEXT PRIMARY KEY,
  top_fabric TEXT,
  top_color TEXT,
  price_affinity TEXT CHECK (price_affinity IN ('budget', 'mid', 'premium')),
  city TEXT,
  country TEXT,
  device_type TEXT,
  network_type TEXT,
  utm_source TEXT,
  utm_campaign TEXT,
  linked_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  linked_phone TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_anonymous_profiles_last_seen
  ON public.anonymous_profiles (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_anonymous_profiles_linked_phone
  ON public.anonymous_profiles (linked_phone)
  WHERE linked_phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_anonymous_profiles_linked_user
  ON public.anonymous_profiles (linked_user_id)
  WHERE linked_user_id IS NOT NULL;

ALTER TABLE public.anonymous_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_anonymous_profiles" ON public.anonymous_profiles;
CREATE POLICY "admin_read_anonymous_profiles" ON public.anonymous_profiles
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_anonymous_profiles" ON public.anonymous_profiles;
CREATE POLICY "admin_manage_anonymous_profiles" ON public.anonymous_profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 2. Behavior Events (High-Signal Micro-Interactions)
CREATE TABLE IF NOT EXISTS public.behavior_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anon_id TEXT NOT NULL REFERENCES public.anonymous_profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'pdp_dwell',
      'image_zoom',
      'scroll_depth',
      'cart_add',
      'cart_remove',
      'coupon_attempt',
      'checkout_step',
      'search_zero_results'
    )
  ),
  product_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_behavior_events_anon_created
  ON public.behavior_events (anon_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_behavior_events_type_created
  ON public.behavior_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_behavior_events_product_type
  ON public.behavior_events (product_id, event_type, created_at DESC)
  WHERE product_id IS NOT NULL;

ALTER TABLE public.behavior_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_behavior_events" ON public.behavior_events;
CREATE POLICY "admin_read_behavior_events" ON public.behavior_events
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_behavior_events" ON public.behavior_events;
CREATE POLICY "admin_manage_behavior_events" ON public.behavior_events
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. Identity Stitching Helper RPC (called from create-order Edge Function)
CREATE OR REPLACE FUNCTION public.stitch_anonymous_profile(
  p_anon_id TEXT,
  p_phone TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  v_clean_phone TEXT;
BEGIN
  IF p_anon_id IS NULL OR btrim(p_anon_id) = '' THEN
    RETURN;
  END IF;

  v_clean_phone := NULLIF(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), '');

  INSERT INTO public.anonymous_profiles (id, linked_user_id, linked_phone, last_seen_at)
  VALUES (btrim(p_anon_id), p_user_id, v_clean_phone, NOW())
  ON CONFLICT (id) DO UPDATE
  SET
    linked_user_id = COALESCE(EXCLUDED.linked_user_id, public.anonymous_profiles.linked_user_id),
    linked_phone = COALESCE(EXCLUDED.linked_phone, public.anonymous_profiles.linked_phone),
    last_seen_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.stitch_anonymous_profile(TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stitch_anonymous_profile(TEXT, TEXT, UUID) TO service_role;

-- 4. Dynamic Merchandising Score (`merch_score`) on Products + Live View
-- Formula: (in_stock * 1000) + (conversion_velocity * 3) + margin_tier_boost + newness_decay
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS material TEXT,
  ADD COLUMN IF NOT EXISTS sub_category TEXT,
  ADD COLUMN IF NOT EXISTS colors TEXT[],
  ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS weather_comfort TEXT,
  ADD COLUMN IF NOT EXISTS related_product_ids TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS conversion_velocity NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS margin_tier_boost NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS merch_score NUMERIC(12,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_products_merch_score
  ON public.products (merch_score DESC, created_at DESC);

CREATE OR REPLACE VIEW public.products_with_merch_score AS
SELECT
  p.id,
  p.title,
  p.price,
  p.description,
  p.image_url,
  p.images,
  p.sku,
  p.category,
  p.sub_category,
  p.is_new,
  p.colors,
  p.material,
  p.stock,
  p.allow_preorder,
  p.weather_comfort,
  p.related_product_ids,
  p.created_at,
  (COALESCE(p.stock, 0) > 0) AS in_stock,
  ROUND(
    (CASE WHEN COALESCE(p.stock, 0) > 0 THEN 1000 ELSE 0 END)
    + (COALESCE(p.conversion_velocity, 0) * 3)
    + COALESCE(p.margin_tier_boost, 0)
    + GREATEST(0, 100 - (EXTRACT(EPOCH FROM (NOW() - COALESCE(p.created_at, NOW()))) / 86400.0) * 2),
    2
  ) AS computed_merch_score
FROM public.products p;

GRANT SELECT ON public.products_with_merch_score TO anon, authenticated, service_role;

-- Recompute & materialize merch_score for Algolia sync and fast indexed sorting
CREATE OR REPLACE FUNCTION public.refresh_product_merch_scores()
RETURNS INTEGER AS $$
DECLARE
  v_updated INTEGER := 0;
BEGIN
  WITH sales_30d AS (
    SELECT
      oi.product_id,
      COALESCE(SUM(oi.quantity), 0)::NUMERIC AS units_sold
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.status NOT IN ('Cancelled', 'Returned')
      AND o.created_at >= NOW() - INTERVAL '30 days'
    GROUP BY oi.product_id
  ),
  views_30d AS (
    SELECT
      be.product_id,
      COUNT(DISTINCT be.anon_id)::NUMERIC AS unique_viewers
    FROM public.behavior_events be
    WHERE be.product_id IS NOT NULL
      AND be.event_type IN ('pdp_dwell', 'cart_add')
      AND be.created_at >= NOW() - INTERVAL '30 days'
    GROUP BY be.product_id
  )
  UPDATE public.products p
  SET
    conversion_velocity = ROUND(
      LEAST(100, (COALESCE(s.units_sold, 0) * 100.0) / GREATEST(COALESCE(v.unique_viewers, 0), 10)),
      2
    ),
    margin_tier_boost = CASE
      WHEN COALESCE(p.price, 0) > 0 AND COALESCE(p.cost_price, 0) > 0 THEN
        CASE
          WHEN ((p.price - p.cost_price) / p.price) >= 0.45 THEN 80
          WHEN ((p.price - p.cost_price) / p.price) >= 0.30 THEN 40
          ELSE 0
        END
      WHEN COALESCE(p.margin_tier_boost, 0) > 0 THEN p.margin_tier_boost
      ELSE 20
    END,
    merch_score = ROUND(
      (CASE WHEN COALESCE(p.stock, 0) > 0 THEN 1000 ELSE 0 END)
      + (ROUND(LEAST(100, (COALESCE(s.units_sold, 0) * 100.0) / GREATEST(COALESCE(v.unique_viewers, 0), 10)), 2) * 3)
      + (
        CASE
          WHEN COALESCE(p.price, 0) > 0 AND COALESCE(p.cost_price, 0) > 0 THEN
            CASE
              WHEN ((p.price - p.cost_price) / p.price) >= 0.45 THEN 80
              WHEN ((p.price - p.cost_price) / p.price) >= 0.30 THEN 40
              ELSE 0
            END
          ELSE COALESCE(p.margin_tier_boost, 20)
        END
      )
      + GREATEST(0, 100 - (EXTRACT(EPOCH FROM (NOW() - COALESCE(p.created_at, NOW()))) / 86400.0) * 2),
      2
    )
  FROM (SELECT id FROM public.products) ids
  LEFT JOIN sales_30d s ON s.product_id = ids.id
  LEFT JOIN views_30d v ON v.product_id = ids.id
  WHERE p.id = ids.id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.refresh_product_merch_scores() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_product_merch_scores() TO service_role;
