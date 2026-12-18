-- ============================================================================
-- schema_v32_growth_foundation.sql
-- Nazrat Growth Engine — Phase 0: Security/RLS Fixes, Privacy/Consent,
-- pgvector, Event Warehouse, Feature Store, Identity Stitching, & Backfill.
-- Apply in Supabase SQL Editor AFTER schema_v31_security_and_rls_fixes.sql.
-- ============================================================================

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- PART A: STEP 0 SECURITY & RLS HARDENING FIXES
-- ============================================================================

-- A1. Fix abandoned_carts public read leak (schema_v21 left FOR ALL USING (true))
DROP POLICY IF EXISTS "Anyone can upsert abandoned carts" ON public.abandoned_carts;
DROP POLICY IF EXISTS "admin_manage_abandoned_carts" ON public.abandoned_carts;
CREATE POLICY "admin_manage_abandoned_carts" ON public.abandoned_carts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Safe server/guest upsert RPC so checkout saves abandoned carts without anon SELECT
CREATE OR REPLACE FUNCTION public.upsert_abandoned_cart(
  p_email TEXT,
  p_cart_data JSONB,
  p_subtotal NUMERIC
)
RETURNS VOID AS $$
BEGIN
  IF p_email IS NULL OR position('@' IN p_email) = 0 THEN
    RETURN;
  END IF;
  INSERT INTO public.abandoned_carts (email, cart_data, subtotal, recovered, email_sent)
  VALUES (lower(btrim(p_email)), COALESCE(p_cart_data, '[]'::JSONB), GREATEST(0, COALESCE(p_subtotal, 0)), FALSE, FALSE)
  ON CONFLICT (email) DO UPDATE
  SET cart_data = EXCLUDED.cart_data,
      subtotal = EXCLUDED.subtotal,
      last_updated = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.upsert_abandoned_cart(TEXT, JSONB, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_abandoned_cart(TEXT, JSONB, NUMERIC) TO anon, authenticated, service_role;

-- A2. Restrict coupons enumeration by anonymous callers (schema_v26)
DROP POLICY IF EXISTS "public_read_coupons" ON public.coupons;
DROP POLICY IF EXISTS "authenticated_read_active_coupons" ON public.coupons;
CREATE POLICY "authenticated_read_active_coupons" ON public.coupons
  FOR SELECT
  USING (
    public.is_admin()
    OR (auth.role() = 'authenticated' AND COALESCE(is_active, TRUE) = TRUE)
  );

-- Public exact-match coupon validator RPC for guest & member checkout
CREATE OR REPLACE FUNCTION public.validate_coupon_public(p_code TEXT)
RETURNS TABLE (
  id UUID,
  code TEXT,
  discount_type TEXT,
  discount_amount NUMERIC,
  minimum_order_amount NUMERIC
) AS $$
BEGIN
  IF p_code IS NULL OR btrim(p_code) = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    c.code,
    c.discount_type,
    COALESCE(c.discount_amount, 0)::NUMERIC AS discount_amount,
    COALESCE(c.minimum_order_amount, 0)::NUMERIC AS minimum_order_amount
  FROM public.coupons c
  WHERE upper(c.code) = upper(btrim(p_code))
    AND COALESCE(c.is_active, TRUE) = TRUE
    AND (c.valid_from IS NULL OR c.valid_from <= NOW())
    AND (c.valid_until IS NULL OR c.valid_until >= NOW())
    AND (c.usage_limit IS NULL OR COALESCE(c.used_count, 0) < c.usage_limit)
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.validate_coupon_public(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_coupon_public(TEXT) TO anon, authenticated, service_role;

-- A3. Lock audit_logs INSERT policy (schema_v28 left WITH CHECK (true))
DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.audit_logs;
CREATE POLICY "Admins can insert audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_admin());

-- A4. Ensure storefront product columns exist safely, then create safe public view
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS material TEXT,
  ADD COLUMN IF NOT EXISTS sub_category TEXT,
  ADD COLUMN IF NOT EXISTS colors TEXT[],
  ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS weather_comfort TEXT,
  ADD COLUMN IF NOT EXISTS related_product_ids TEXT[] DEFAULT '{}';

CREATE OR REPLACE VIEW public.products_public AS
SELECT
  id,
  title,
  price,
  description,
  image_url,
  images,
  sku,
  category,
  sub_category,
  is_new,
  colors,
  material,
  stock,
  allow_preorder,
  weather_comfort,
  related_product_ids,
  created_at
FROM public.products;

GRANT SELECT ON public.products_public TO anon, authenticated, service_role;

-- ============================================================================
-- PART B: ENGINE CONFIG, FEATURE FLAGS, PRIVACY & CONSENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.engine_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  holdout_percentage INTEGER NOT NULL DEFAULT 10 CHECK (holdout_percentage BETWEEN 0 AND 25),
  free_shipping_threshold NUMERIC(10,2) NOT NULL DEFAULT 5000,
  min_margin_floor_pct NUMERIC(5,2) NOT NULL DEFAULT 25,
  prepaid_discount_bdt NUMERIC(10,2) NOT NULL DEFAULT 50,
  prepaid_min_order_bdt NUMERIC(10,2) NOT NULL DEFAULT 1500,
  llm_monthly_budget_usd NUMERIC(8,2) NOT NULL DEFAULT 15,
  llm_spend_month_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
  llm_spend_reset_month TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM'),
  stage_b_min_orders INTEGER NOT NULL DEFAULT 500,
  stage_b_min_sessions INTEGER NOT NULL DEFAULT 5000,
  stage_c_min_orders INTEGER NOT NULL DEFAULT 5000,
  stage_c_min_sessions INTEGER NOT NULL DEFAULT 50000,
  whatsapp_number TEXT DEFAULT '',
  module_flags JSONB NOT NULL DEFAULT jsonb_build_object(
    'data_collection', true,
    'recommendations', true,
    'cart_optimizer', true,
    'hybrid_search', true,
    'cod_risk', true,
    'social_proof', true,
    'ctl', false,
    'bandits', false,
    'stylist', false,
    'visual_search', false,
    'review_intel', false,
    'lifecycle', false,
    'demand_intel', false,
    'stage_b_enabled', false,
    'stage_c_enabled', false
  ),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.engine_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.engine_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_engine_config" ON public.engine_config;
CREATE POLICY "admin_manage_engine_config" ON public.engine_config
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.consent_preferences (
  anonymous_id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  analytics_granted BOOLEAN NOT NULL DEFAULT FALSE,
  marketing_granted BOOLEAN NOT NULL DEFAULT FALSE,
  personalization_granted BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.consent_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_read_consent_preferences" ON public.consent_preferences;
CREATE POLICY "admin_read_consent_preferences" ON public.consent_preferences
  FOR SELECT USING (public.is_admin() OR auth.uid() = user_id);
DROP POLICY IF EXISTS "admin_write_consent_preferences" ON public.consent_preferences;
CREATE POLICY "admin_write_consent_preferences" ON public.consent_preferences
  FOR ALL USING (public.is_admin() OR auth.uid() = user_id)
  WITH CHECK (public.is_admin() OR auth.uid() = user_id);

-- ============================================================================
-- PART C: IDENTITY STITCHING, EVENTS & FEATURE WAREHOUSE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.identity_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anonymous_id TEXT NOT NULL,
  phone_hash TEXT,
  email_hash TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 1.0,
  source TEXT NOT NULL DEFAULT 'checkout',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_identity_links_unique_pair
  ON public.identity_links (anonymous_id, COALESCE(phone_hash, ''), COALESCE(email_hash, ''));
CREATE INDEX IF NOT EXISTS idx_identity_links_phone_hash
  ON public.identity_links (phone_hash) WHERE phone_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_identity_links_user_id
  ON public.identity_links (user_id) WHERE user_id IS NOT NULL;

ALTER TABLE public.identity_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_identity_links" ON public.identity_links;
CREATE POLICY "admin_manage_identity_links" ON public.identity_links
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT UNIQUE,
  event_name TEXT NOT NULL CHECK (
    event_name IN (
      'product_impression',
      'product_viewed',
      'add_to_cart',
      'remove_from_cart',
      'wishlist_add',
      'search',
      'search_result_click',
      'checkout_start',
      'order_placed',
      'order_delivered',
      'order_refused',
      'return_requested',
      'review_submitted'
    )
  ),
  anonymous_id TEXT NOT NULL,
  session_id TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  phone_hash TEXT,
  product_id TEXT,
  query_text TEXT,
  order_id UUID,
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  device_type TEXT NOT NULL DEFAULT 'mobile',
  sample_rate NUMERIC(5,4) NOT NULL DEFAULT 1.0,
  in_holdout BOOLEAN NOT NULL DEFAULT FALSE,
  properties JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_name_created
  ON public.events (event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_anon_created
  ON public.events (anonymous_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_product_name_created
  ON public.events (product_id, event_name, created_at DESC)
  WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_phone_hash_created
  ON public.events (phone_hash, created_at DESC)
  WHERE phone_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_session_created
  ON public.events (session_id, created_at DESC)
  WHERE session_id IS NOT NULL;

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_events" ON public.events;
CREATE POLICY "admin_manage_events" ON public.events
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.product_features (
  product_id TEXT PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  ai_tags JSONB NOT NULL DEFAULT '{}'::JSONB,
  en_description TEXT,
  bn_description TEXT,
  seo_title TEXT,
  alt_text TEXT,
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  color_family TEXT,
  pattern TEXT,
  fabric_look TEXT,
  neckline TEXT,
  sleeve TEXT,
  silhouette TEXT,
  occasion TEXT[] NOT NULL DEFAULT '{}',
  modesty_level TEXT,
  style_vibe TEXT,
  fit_mode TEXT NOT NULL DEFAULT 'multi_size'
    CHECK (fit_mode IN ('multi_size', 'unstitched', 'free_size')),
  embedding_text vector(768),
  embedding_image vector(768),
  impressions_30d INTEGER NOT NULL DEFAULT 0,
  views_30d INTEGER NOT NULL DEFAULT 0,
  atc_30d INTEGER NOT NULL DEFAULT 0,
  orders_30d INTEGER NOT NULL DEFAULT 0,
  orders_7d INTEGER NOT NULL DEFAULT 0,
  returns_30d INTEGER NOT NULL DEFAULT 0,
  wilson_score NUMERIC(10,8) NOT NULL DEFAULT 0,
  margin_pct NUMERIC(6,2),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.product_features ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_product_features" ON public.product_features;
CREATE POLICY "public_read_product_features" ON public.product_features
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_product_features" ON public.product_features;
CREATE POLICY "admin_write_product_features" ON public.product_features
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.user_features (
  subject_key TEXT PRIMARY KEY, -- 'anon:<id>' or 'ph:<hash>'
  anonymous_id TEXT,
  phone_hash TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recency_days INTEGER,
  frequency INTEGER NOT NULL DEFAULT 0,
  monetary_bdt NUMERIC(12,2) NOT NULL DEFAULT 0,
  rfm_segment TEXT NOT NULL DEFAULT 'new',
  category_affinity JSONB NOT NULL DEFAULT '{}'::JSONB,
  preferred_price_min NUMERIC(10,2),
  preferred_price_max NUMERIC(10,2),
  last_viewed_product_ids TEXT[] NOT NULL DEFAULT '{}',
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  opt_out BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_features_anon
  ON public.user_features (anonymous_id) WHERE anonymous_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_features_phone
  ON public.user_features (phone_hash) WHERE phone_hash IS NOT NULL;

ALTER TABLE public.user_features ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_user_features" ON public.user_features;
CREATE POLICY "admin_manage_user_features" ON public.user_features
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.item_item_scores (
  source_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  target_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  score_type TEXT NOT NULL CHECK (score_type IN ('co_occurrence', 'content', 'ctl')),
  score NUMERIC(10,6) NOT NULL DEFAULT 0,
  co_count INTEGER NOT NULL DEFAULT 0,
  reason_code TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (source_product_id, target_product_id, score_type)
);

CREATE INDEX IF NOT EXISTS idx_item_item_lookup
  ON public.item_item_scores (source_product_id, score_type, score DESC);

ALTER TABLE public.item_item_scores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_item_item_scores" ON public.item_item_scores;
CREATE POLICY "public_read_item_item_scores" ON public.item_item_scores
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin_write_item_item_scores" ON public.item_item_scores;
CREATE POLICY "admin_write_item_item_scores" ON public.item_item_scores
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.experiment_assignments (
  anonymous_id TEXT NOT NULL,
  experiment_key TEXT NOT NULL,
  variant TEXT NOT NULL,
  in_holdout BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (anonymous_id, experiment_key)
);

ALTER TABLE public.experiment_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_experiment_assignments" ON public.experiment_assignments;
CREATE POLICY "admin_manage_experiment_assignments" ON public.experiment_assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.engine_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module TEXT NOT NULL,
  subject_key TEXT,
  surface TEXT,
  in_holdout BOOLEAN NOT NULL DEFAULT FALSE,
  fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  reason_codes JSONB NOT NULL DEFAULT '[]'::JSONB,
  result_ids TEXT[] NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_engine_decisions_module_created
  ON public.engine_decisions (module, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_engine_decisions_created
  ON public.engine_decisions (created_at DESC);

ALTER TABLE public.engine_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_manage_engine_decisions" ON public.engine_decisions;
CREATE POLICY "admin_manage_engine_decisions" ON public.engine_decisions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- PART D: HELPER FUNCTIONS, BACKFILL, NIGHTLY FEATURE JOB & PRIVACY ERASURE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.normalize_and_hash_phone(p_phone TEXT)
RETURNS TEXT AS $$
DECLARE
  v_digits TEXT;
  v_norm TEXT;
BEGIN
  IF p_phone IS NULL OR btrim(p_phone) = '' THEN
    RETURN NULL;
  END IF;
  v_digits := regexp_replace(p_phone, '\D', '', 'g');
  IF length(v_digits) >= 11 AND right(v_digits, 11) LIKE '01%' THEN
    v_norm := right(v_digits, 11);
  ELSIF length(v_digits) = 10 AND v_digits LIKE '1%' THEN
    v_norm := '0' || v_digits;
  ELSE
    v_norm := v_digits;
  END IF;
  IF v_norm = '' THEN
    RETURN NULL;
  END IF;
  RETURN encode(digest('nazrat-bd-phone:' || v_norm, 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.wilson_lower_bound(p_pos INTEGER, p_total INTEGER)
RETURNS NUMERIC AS $$
DECLARE
  v_z NUMERIC := 1.96;
  v_n NUMERIC;
  v_p NUMERIC;
BEGIN
  IF p_total IS NULL OR p_total <= 0 OR p_pos IS NULL OR p_pos <= 0 THEN
    RETURN 0;
  END IF;
  v_n := p_total::NUMERIC;
  v_p := LEAST(1, GREATEST(0, p_pos::NUMERIC / v_n));
  RETURN ROUND(
    (
      (v_p + (v_z * v_z) / (2 * v_n) - v_z * sqrt((v_p * (1 - v_p) + (v_z * v_z) / (4 * v_n)) / v_n))
      / (1 + (v_z * v_z) / v_n)
    ),
    8
  );
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Recompute product_features, user_features (RFM), and item_item_scores (co-occurrence)
CREATE OR REPLACE FUNCTION public.recompute_growth_features()
RETURNS JSONB AS $$
DECLARE
  v_products_updated INTEGER := 0;
  v_users_updated INTEGER := 0;
  v_pairs_updated INTEGER := 0;
BEGIN
  -- 1. Ensure product_features row exists for all products and refresh rolling metrics
  INSERT INTO public.product_features (product_id, fit_mode, margin_pct, updated_at)
  SELECT
    p.id,
    CASE
      WHEN lower(coalesce(p.sub_category, p.category, '')) ~ '(saree|three piece|3-piece|unstitched|hijab|scarf|bag|jewellery|fragrance)'
        THEN 'unstitched'
      ELSE 'multi_size'
    END,
    CASE
      WHEN p.price > 0 AND COALESCE(p.cost_price, 0) > 0
        THEN ROUND(((p.price - p.cost_price) / p.price) * 100, 2)
      ELSE NULL
    END,
    NOW()
  FROM public.products p
  ON CONFLICT (product_id) DO UPDATE
  SET margin_pct = EXCLUDED.margin_pct,
      updated_at = NOW();

  WITH agg AS (
    SELECT
      e.product_id,
      COUNT(*) FILTER (WHERE e.event_name = 'product_impression' AND e.created_at >= NOW() - INTERVAL '30 days') AS imp_30,
      COUNT(*) FILTER (WHERE e.event_name = 'product_viewed' AND e.created_at >= NOW() - INTERVAL '30 days') AS views_30,
      COUNT(*) FILTER (WHERE e.event_name = 'add_to_cart' AND e.created_at >= NOW() - INTERVAL '30 days') AS atc_30,
      COUNT(*) FILTER (WHERE e.event_name = 'order_placed' AND e.created_at >= NOW() - INTERVAL '30 days') AS ord_30,
      COUNT(*) FILTER (WHERE e.event_name = 'order_placed' AND e.created_at >= NOW() - INTERVAL '7 days') AS ord_7,
      COUNT(*) FILTER (WHERE e.event_name IN ('order_refused', 'return_requested') AND e.created_at >= NOW() - INTERVAL '30 days') AS ret_30
    FROM public.events e
    WHERE e.product_id IS NOT NULL
    GROUP BY e.product_id
  )
  UPDATE public.product_features pf
  SET
    impressions_30d = COALESCE(a.imp_30, 0),
    views_30d = COALESCE(a.views_30, 0),
    atc_30d = COALESCE(a.atc_30, 0),
    orders_30d = COALESCE(a.ord_30, 0),
    orders_7d = COALESCE(a.ord_7, 0),
    returns_30d = COALESCE(a.ret_30, 0),
    wilson_score = public.wilson_lower_bound(
      COALESCE(a.ord_30, 0)::INT + COALESCE(a.atc_30, 0)::INT,
      GREATEST(COALESCE(a.views_30, 0)::INT, COALESCE(a.ord_30, 0)::INT + COALESCE(a.atc_30, 0)::INT + 5)
    ),
    updated_at = NOW()
  FROM agg a
  WHERE pf.product_id = a.product_id;

  GET DIAGNOSTICS v_products_updated = ROW_COUNT;

  -- 2. Refresh RFM & category affinity in user_features keyed by phone_hash (stitched) or anonymous_id
  WITH order_rfm AS (
    SELECT
      COALESCE('ph:' || public.normalize_and_hash_phone(o.phone), 'usr:' || o.user_id::TEXT) AS s_key,
      public.normalize_and_hash_phone(o.phone) AS p_hash,
      MAX(o.user_id) AS u_id,
      GREATEST(0, EXTRACT(DAY FROM (NOW() - MAX(o.created_at)))::INT) AS recency_days,
      COUNT(*) FILTER (WHERE o.status NOT IN ('Cancelled')) AS freq,
      COALESCE(SUM(o.total_amount) FILTER (WHERE o.status NOT IN ('Cancelled', 'Returned')), 0) AS monetary
    FROM public.orders o
    WHERE COALESCE(o.phone, '') <> '' OR o.user_id IS NOT NULL
    GROUP BY 1, 2
  )
  INSERT INTO public.user_features (
    subject_key, phone_hash, user_id, recency_days, frequency, monetary_bdt, rfm_segment, updated_at
  )
  SELECT
    r.s_key,
    r.p_hash,
    r.u_id,
    r.recency_days,
    r.freq,
    r.monetary,
    CASE
      WHEN r.freq >= 3 AND r.recency_days <= 45 THEN 'vip_champion'
      WHEN r.freq >= 2 AND r.recency_days <= 90 THEN 'loyal'
      WHEN r.recency_days > 120 AND r.freq >= 1 THEN 'at_risk'
      WHEN r.freq = 1 THEN 'one_time_buyer'
      ELSE 'new'
    END,
    NOW()
  FROM order_rfm r
  ON CONFLICT (subject_key) DO UPDATE
  SET phone_hash = COALESCE(EXCLUDED.phone_hash, public.user_features.phone_hash),
      user_id = COALESCE(EXCLUDED.user_id, public.user_features.user_id),
      recency_days = EXCLUDED.recency_days,
      frequency = EXCLUDED.frequency,
      monetary_bdt = EXCLUDED.monetary_bdt,
      rfm_segment = EXCLUDED.rfm_segment,
      updated_at = NOW();

  GET DIAGNOSTICS v_users_updated = ROW_COUNT;

  -- 3. Refresh co-occurrence scores from multi-item non-cancelled orders (cosine-normalized)
  WITH item_counts AS (
    SELECT oi.product_id, COUNT(DISTINCT oi.order_id)::NUMERIC AS cnt
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.status NOT IN ('Cancelled')
    GROUP BY oi.product_id
  ),
  pair_counts AS (
    SELECT
      a.product_id AS src,
      b.product_id AS tgt,
      COUNT(DISTINCT a.order_id)::INT AS co_cnt
    FROM public.order_items a
    JOIN public.order_items b ON a.order_id = b.order_id AND a.product_id <> b.product_id
    JOIN public.orders o ON o.id = a.order_id
    WHERE o.status NOT IN ('Cancelled')
    GROUP BY a.product_id, b.product_id
  )
  INSERT INTO public.item_item_scores (source_product_id, target_product_id, score_type, score, co_count, reason_code, updated_at)
  SELECT
    p.src,
    p.tgt,
    'co_occurrence',
    ROUND((p.co_cnt::NUMERIC / NULLIF(sqrt(ca.cnt * cb.cnt), 0))::NUMERIC, 6),
    p.co_cnt,
    'bought_together',
    NOW()
  FROM pair_counts p
  JOIN item_counts ca ON ca.product_id = p.src
  JOIN item_counts cb ON cb.product_id = p.tgt
  JOIN public.products pa ON pa.id = p.src
  JOIN public.products pb ON pb.id = p.tgt
  ON CONFLICT (source_product_id, target_product_id, score_type) DO UPDATE
  SET score = EXCLUDED.score,
      co_count = EXCLUDED.co_count,
      reason_code = EXCLUDED.reason_code,
      updated_at = NOW();

  GET DIAGNOSTICS v_pairs_updated = ROW_COUNT;

  RETURN jsonb_build_object(
    'products_updated', v_products_updated,
    'users_updated', v_users_updated,
    'cooccurrence_pairs', v_pairs_updated,
    'ran_at', NOW()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Historical backfill from orders, order_items, and reviews (idempotent)
CREATE OR REPLACE FUNCTION public.backfill_growth_events()
RETURNS JSONB AS $$
DECLARE
  v_placed INTEGER := 0;
  v_outcomes INTEGER := 0;
  v_reviews INTEGER := 0;
  v_recompute JSONB;
BEGIN
  -- 1. Backfill order_placed per order item
  INSERT INTO public.events (
    event_id, event_name, anonymous_id, user_id, phone_hash, product_id, order_id,
    traffic_source, device_type, properties, created_at
  )
  SELECT
    'bf_placed_' || o.id::TEXT || '_' || oi.product_id,
    'order_placed',
    COALESCE('usr_' || o.user_id::TEXT, 'ph_' || COALESCE(public.normalize_and_hash_phone(o.phone), o.id::TEXT)),
    o.user_id,
    public.normalize_and_hash_phone(o.phone),
    oi.product_id,
    o.id,
    COALESCE(o.order_source, 'web'),
    'unknown',
    jsonb_build_object('quantity', oi.quantity, 'price', oi.price, 'payment_method', o.payment_method, 'backfilled', true),
    o.created_at
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  ON CONFLICT (event_id) DO NOTHING;
  GET DIAGNOSTICS v_placed = ROW_COUNT;

  -- 2. Backfill order outcomes (delivered / refused / returned)
  INSERT INTO public.events (
    event_id, event_name, anonymous_id, user_id, phone_hash, product_id, order_id,
    traffic_source, device_type, properties, created_at
  )
  SELECT
    'bf_outcome_' || o.id::TEXT || '_' || oi.product_id || '_' || o.status,
    CASE
      WHEN o.status = 'Delivered' THEN 'order_delivered'
      WHEN o.status = 'Returned' THEN 'return_requested'
      ELSE 'order_refused'
    END,
    COALESCE('usr_' || o.user_id::TEXT, 'ph_' || COALESCE(public.normalize_and_hash_phone(o.phone), o.id::TEXT)),
    o.user_id,
    public.normalize_and_hash_phone(o.phone),
    oi.product_id,
    o.id,
    COALESCE(o.order_source, 'web'),
    'unknown',
    jsonb_build_object('status', o.status, 'total_amount', o.total_amount, 'backfilled', true),
    o.created_at
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.status IN ('Delivered', 'Returned', 'Cancelled')
  ON CONFLICT (event_id) DO NOTHING;
  GET DIAGNOSTICS v_outcomes = ROW_COUNT;

  -- 3. Backfill review_submitted
  INSERT INTO public.events (
    event_id, event_name, anonymous_id, user_id, product_id, properties, created_at
  )
  SELECT
    'bf_review_' || r.id::TEXT,
    'review_submitted',
    COALESCE('usr_' || r.user_id::TEXT, 'rev_' || r.id::TEXT),
    r.user_id,
    r.product_id,
    jsonb_build_object('rating', r.rating, 'verified', r.is_verified_purchase, 'backfilled', true),
    r.created_at
  FROM public.reviews r
  ON CONFLICT (event_id) DO NOTHING;
  GET DIAGNOSTICS v_reviews = ROW_COUNT;

  -- 4. Run feature recomputation
  v_recompute := public.recompute_growth_features();

  RETURN jsonb_build_object(
    'order_placed_inserted', v_placed,
    'order_outcomes_inserted', v_outcomes,
    'reviews_inserted', v_reviews,
    'features', v_recompute
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Privacy export / deletion helper (callable server-side via service_role)
CREATE OR REPLACE FUNCTION public.delete_or_anonymize_customer_data(
  p_anonymous_id TEXT DEFAULT NULL,
  p_phone_hash TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_events_deleted INTEGER := 0;
  v_links_deleted INTEGER := 0;
BEGIN
  DELETE FROM public.events
  WHERE (p_anonymous_id IS NOT NULL AND anonymous_id = p_anonymous_id)
     OR (p_phone_hash IS NOT NULL AND phone_hash = p_phone_hash)
     OR (p_user_id IS NOT NULL AND user_id = p_user_id);
  GET DIAGNOSTICS v_events_deleted = ROW_COUNT;

  DELETE FROM public.identity_links
  WHERE (p_anonymous_id IS NOT NULL AND anonymous_id = p_anonymous_id)
     OR (p_phone_hash IS NOT NULL AND phone_hash = p_phone_hash)
     OR (p_user_id IS NOT NULL AND user_id = p_user_id);
  GET DIAGNOSTICS v_links_deleted = ROW_COUNT;

  DELETE FROM public.user_features
  WHERE (p_anonymous_id IS NOT NULL AND anonymous_id = p_anonymous_id)
     OR (p_phone_hash IS NOT NULL AND phone_hash = p_phone_hash)
     OR (p_user_id IS NOT NULL AND user_id = p_user_id);

  IF p_anonymous_id IS NOT NULL OR p_user_id IS NOT NULL THEN
    DELETE FROM public.consent_preferences
    WHERE (p_anonymous_id IS NOT NULL AND anonymous_id = p_anonymous_id)
       OR (p_user_id IS NOT NULL AND user_id = p_user_id);
  END IF;

  RETURN jsonb_build_object(
    'events_deleted', v_events_deleted,
    'identity_links_deleted', v_links_deleted
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.recompute_growth_features() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recompute_growth_features() TO service_role;
REVOKE ALL ON FUNCTION public.backfill_growth_events() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.backfill_growth_events() TO service_role;
REVOKE ALL ON FUNCTION public.delete_or_anonymize_customer_data(TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_or_anonymize_customer_data(TEXT, TEXT, UUID) TO service_role;

-- Optional pg_cron schedule (registers cleanly if pg_cron extension is active)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('nazrat-nightly-growth-features')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nazrat-nightly-growth-features');

    PERFORM cron.schedule(
      'nazrat-nightly-growth-features',
      '30 20 * * *', -- 02:30 AM Asia/Dhaka (20:30 UTC)
      'SELECT public.recompute_growth_features();'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
