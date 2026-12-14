-- ============================================================================
-- schema_v29_atomic_checkout.sql
-- Phase 1: P0 Atomic Checkout, Row-Locked Inventory, Idempotent bKash &
-- Lifecycle Loyalty Rules.
-- Apply in Supabase SQL Editor BEFORE schema_v30_erp_hub.sql.
-- ============================================================================

-- 1. Ensure required columns exist across products, coupons, orders, order_items, store_settings
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weather_comfort TEXT;

ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS minimum_order_amount DECIMAL(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valid_from TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS valid_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_limit INTEGER,
  ADD COLUMN IF NOT EXISTS used_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS vat_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'BDT',
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'Bangladesh',
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS order_notes TEXT,
  ADD COLUMN IF NOT EXISTS division TEXT,
  ADD COLUMN IF NOT EXISTS district TEXT,
  ADD COLUMN IF NOT EXISTS area TEXT,
  ADD COLUMN IF NOT EXISTS order_source TEXT NOT NULL DEFAULT 'web',
  ADD COLUMN IF NOT EXISTS bkash_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS loyalty_points_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS loyalty_points_amount INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS variant TEXT,
  ADD COLUMN IF NOT EXISTS cost_price DECIMAL(12,2) NOT NULL DEFAULT 0;

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS abandoned_cart_engine TEXT NOT NULL DEFAULT 'resend';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'store_settings_abandoned_cart_engine_check'
  ) THEN
    ALTER TABLE public.store_settings
      ADD CONSTRAINT store_settings_abandoned_cart_engine_check
      CHECK (abandoned_cart_engine IN ('resend', 'klaviyo'));
  END IF;
END $$;

-- 2. Immutable Stock Movements Ledger (used by atomic checkout + ERP hub)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('purchase', 'web_sale', 'dm_sale', 'return_rto', 'damage', 'adjustment')
  ),
  reference_id TEXT,
  notes TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_created
  ON public.stock_movements (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type_created
  ON public.stock_movements (movement_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_unpaid_bkash
  ON public.orders (payment_method, payment_status, status, created_at)
  WHERE payment_method = 'bkash';

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_stock_movements" ON public.stock_movements;
CREATE POLICY "admin_read_stock_movements" ON public.stock_movements
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "admin_insert_stock_movements" ON public.stock_movements;
CREATE POLICY "admin_insert_stock_movements" ON public.stock_movements
  FOR INSERT WITH CHECK (public.is_admin());

-- Intentionally NO UPDATE or DELETE policies: stock_movements is an immutable ledger.

-- 3. Helper: safely parse numeric price from text/numeric
CREATE OR REPLACE FUNCTION public._parse_price_numeric(p_val TEXT)
RETURNS NUMERIC AS $$
DECLARE
  v_clean TEXT;
BEGIN
  IF p_val IS NULL OR btrim(p_val) = '' THEN
    RETURN 0;
  END IF;
  v_clean := regexp_replace(p_val, '[^0-9.]', '', 'g');
  IF v_clean = '' THEN
    RETURN 0;
  END IF;
  RETURN v_clean::NUMERIC;
EXCEPTION WHEN OTHERS THEN
  RETURN 0;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 4. Atomic Order Creation RPC (Single Transaction + FOR UPDATE row locking)
CREATE OR REPLACE FUNCTION public.create_order_atomic(p_payload JSONB)
RETURNS JSONB AS $$
DECLARE
  v_items JSONB;
  v_item JSONB;
  v_pid TEXT;
  v_qty INTEGER;
  v_variant TEXT;
  v_is_bundle BOOLEAN;
  v_bundle_discount NUMERIC;
  v_product RECORD;
  v_unit_price NUMERIC;
  v_line_price NUMERIC;
  v_subtotal NUMERIC := 0;
  v_discount NUMERIC := 0;
  v_shipping_fee NUMERIC := 0;
  v_vat_amount NUMERIC := 0;
  v_total_amount NUMERIC := 0;
  v_payment_method TEXT;
  v_status TEXT;
  v_coupon_code TEXT;
  v_coupon RECORD;
  v_applied_coupon_code TEXT := NULL;
  v_user_id UUID;
  v_actor_id UUID;
  v_order_source TEXT;
  v_movement_type TEXT;
  v_include_vat BOOLEAN;
  v_city TEXT;
  v_district TEXT;
  v_area TEXT;
  v_area_zone TEXT;
  v_order_id UUID;
  v_new_stock INTEGER;
  v_order_items JSONB := '[]'::JSONB;
  v_cost_price NUMERIC;
BEGIN
  v_items := p_payload->'items';
  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty.';
  END IF;

  IF NULLIF(btrim(COALESCE(p_payload->>'full_name', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer full name is required.';
  END IF;
  IF NULLIF(btrim(COALESCE(p_payload->>'phone', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer phone number is required.';
  END IF;
  IF NULLIF(btrim(COALESCE(p_payload->>'address', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Delivery address is required.';
  END IF;

  v_payment_method := CASE WHEN lower(COALESCE(p_payload->>'payment_method', 'cod')) = 'bkash' THEN 'bkash' ELSE 'cod' END;
  v_order_source := CASE WHEN COALESCE(p_payload->>'order_source', 'web') IN ('web', 'dm_pos') THEN p_payload->>'order_source' ELSE 'web' END;
  v_movement_type := CASE WHEN v_order_source = 'dm_pos' THEN 'dm_sale' ELSE 'web_sale' END;
  v_include_vat := COALESCE((p_payload->>'include_vat')::BOOLEAN, TRUE);
  v_user_id := NULLIF(btrim(COALESCE(p_payload->>'user_id', '')), '')::UUID;
  v_actor_id := NULLIF(btrim(COALESCE(p_payload->>'actor_id', '')), '')::UUID;
  v_coupon_code := NULLIF(btrim(COALESCE(p_payload->>'coupon_code', '')), '');
  v_city := COALESCE(NULLIF(btrim(p_payload->>'city'), ''), 'Dhaka');
  v_district := NULLIF(btrim(COALESCE(p_payload->>'district', '')), '');
  v_area := NULLIF(btrim(COALESCE(p_payload->>'area', '')), '');
  v_area_zone := lower(COALESCE(p_payload->>'delivery_zone', ''));

  -- Lock & validate all product rows in deterministic order to prevent deadlocks
  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(v_items) AS elems(value)
    ORDER BY COALESCE(value->>'product_id', value->>'productId', value->>'id') ASC
  LOOP
    v_pid := COALESCE(v_item->>'product_id', v_item->>'productId', v_item->>'id');
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_variant := NULLIF(btrim(COALESCE(v_item->>'variant', '')), '');
    v_is_bundle := COALESCE((v_item->>'is_bundle_item')::BOOLEAN, (v_item->>'isBundleItem')::BOOLEAN, FALSE);

    IF v_pid IS NULL OR v_pid = '' THEN
      RAISE EXCEPTION 'Invalid product reference in cart.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_pid
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', v_pid;
    END IF;

    IF NOT COALESCE(v_product.allow_preorder, FALSE) AND COALESCE(v_product.stock, 0) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Available: %, Requested: %',
        v_product.title, COALESCE(v_product.stock, 0), v_qty;
    END IF;

    v_unit_price := public._parse_price_numeric(v_product.price::TEXT);
    v_bundle_discount := 0;

    -- Verify bundle discount against active bundles table if marked as bundle item
    IF v_is_bundle THEN
      SELECT COALESCE(b.discount_percentage, 0) INTO v_bundle_discount
      FROM public.bundles b
      WHERE b.bundle_product_id = v_pid
        AND b.active = TRUE
      LIMIT 1;
      v_bundle_discount := LEAST(50, GREATEST(0, COALESCE(v_bundle_discount, 0)));
    END IF;

    v_line_price := ROUND(v_unit_price * (1 - (v_bundle_discount / 100.0)), 2);
    v_subtotal := v_subtotal + (v_line_price * v_qty);
    v_cost_price := COALESCE(v_product.cost_price, 0);

    v_order_items := v_order_items || jsonb_build_object(
      'product_id', v_product.id,
      'sku', v_product.sku,
      'title', v_product.title,
      'price', v_line_price,
      'cost_price', v_cost_price,
      'quantity', v_qty,
      'image_url', COALESCE(v_item->>'image_url', v_item->>'imageUrl', v_product.image_url),
      'variant', v_variant,
      'prev_stock', COALESCE(v_product.stock, 0)
    );
  END LOOP;

  -- Validate coupon atomically (lock row & increment used_count)
  IF v_coupon_code IS NOT NULL THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE upper(code) = upper(v_coupon_code)
      AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid or inactive coupon code: %', v_coupon_code;
    END IF;

    IF v_coupon.valid_from IS NOT NULL AND NOW() < v_coupon.valid_from THEN
      RAISE EXCEPTION 'Coupon % is not active yet.', v_coupon.code;
    END IF;

    IF v_coupon.valid_until IS NOT NULL AND NOW() > v_coupon.valid_until THEN
      RAISE EXCEPTION 'Coupon % has expired.', v_coupon.code;
    END IF;

    IF v_coupon.usage_limit IS NOT NULL AND COALESCE(v_coupon.used_count, 0) >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon % usage limit has been reached.', v_coupon.code;
    END IF;

    IF v_coupon.minimum_order_amount IS NOT NULL AND v_subtotal < v_coupon.minimum_order_amount THEN
      RAISE EXCEPTION 'Minimum spend of ৳% required for coupon %.', v_coupon.minimum_order_amount, v_coupon.code;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount := ROUND(v_subtotal * (COALESCE(v_coupon.discount_amount, 0) / 100.0), 2);
    ELSE
      v_discount := COALESCE(v_coupon.discount_amount, 0);
    END IF;
    v_discount := LEAST(v_subtotal, GREATEST(0, v_discount));
    v_applied_coupon_code := v_coupon.code;

    UPDATE public.coupons
    SET used_count = COALESCE(used_count, 0) + 1
    WHERE id = v_coupon.id;
  END IF;

  -- Compute deterministic Bangladesh shipping fee
  IF v_order_source = 'dm_pos' AND (p_payload ? 'shipping_fee') THEN
    v_shipping_fee := GREATEST(0, COALESCE((p_payload->>'shipping_fee')::NUMERIC, 0));
  ELSIF v_area_zone = 'dhaka_metro' THEN
    v_shipping_fee := 80;
  ELSIF v_area_zone = 'dhaka_sub' THEN
    v_shipping_fee := 120;
  ELSIF v_area_zone = 'outside_dhaka' THEN
    v_shipping_fee := 150;
  ELSIF lower(v_city) = 'dhaka' OR lower(COALESCE(v_district, '')) = 'dhaka' THEN
    v_shipping_fee := 80;
  ELSE
    v_shipping_fee := 150;
  END IF;

  v_vat_amount := CASE WHEN v_include_vat THEN ROUND(v_subtotal * 0.05) ELSE 0 END;
  v_total_amount := GREATEST(0, v_subtotal - v_discount) + v_shipping_fee + v_vat_amount;
  v_status := CASE WHEN v_payment_method = 'bkash' THEN 'Awaiting Payment' ELSE 'Pending' END;

  -- Insert Order
  INSERT INTO public.orders (
    user_id,
    full_name,
    email,
    phone,
    address,
    city,
    division,
    district,
    area,
    country,
    postal_code,
    subtotal,
    shipping_fee,
    discount_amount,
    vat_amount,
    total_amount,
    currency,
    status,
    payment_method,
    payment_status,
    coupon_code,
    order_notes,
    order_source,
    loyalty_points_awarded,
    loyalty_points_amount
  ) VALUES (
    v_user_id,
    btrim(p_payload->>'full_name'),
    NULLIF(btrim(COALESCE(p_payload->>'email', '')), ''),
    btrim(p_payload->>'phone'),
    btrim(p_payload->>'address'),
    v_city,
    v_district,
    v_district,
    v_area,
    COALESCE(NULLIF(btrim(p_payload->>'country'), ''), 'Bangladesh'),
    NULLIF(btrim(COALESCE(p_payload->>'postal_code', '')), ''),
    v_subtotal,
    v_shipping_fee,
    v_discount,
    v_vat_amount,
    v_total_amount,
    COALESCE(NULLIF(btrim(p_payload->>'currency'), ''), 'BDT'),
    v_status,
    v_payment_method,
    'Pending',
    v_applied_coupon_code,
    NULLIF(btrim(COALESCE(p_payload->>'order_notes', '')), ''),
    v_order_source,
    FALSE,
    0
  )
  RETURNING id INTO v_order_id;

  -- Override division properly if provided
  IF NULLIF(btrim(COALESCE(p_payload->>'division', '')), '') IS NOT NULL THEN
    UPDATE public.orders SET division = btrim(p_payload->>'division') WHERE id = v_order_id;
  END IF;

  -- Insert Order Items, Decrement Stock, Record Immutable Stock Movement
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_order_items) AS elems(value)
  LOOP
    v_pid := v_item->>'product_id';
    v_qty := (v_item->>'quantity')::INTEGER;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      title,
      price,
      cost_price,
      quantity,
      image_url,
      variant
    ) VALUES (
      v_order_id,
      v_pid,
      v_item->>'title',
      (v_item->>'price')::NUMERIC,
      COALESCE((v_item->>'cost_price')::NUMERIC, 0),
      v_qty,
      v_item->>'image_url',
      NULLIF(v_item->>'variant', '')
    );

    UPDATE public.products
    SET stock = GREATEST(0, COALESCE(stock, 0) - v_qty)
    WHERE id = v_pid
    RETURNING stock INTO v_new_stock;

    INSERT INTO public.stock_movements (
      product_id,
      sku,
      delta,
      balance_after,
      movement_type,
      reference_id,
      notes,
      actor_id
    ) VALUES (
      v_pid,
      NULLIF(v_item->>'sku', ''),
      -v_qty,
      v_new_stock,
      v_movement_type,
      v_order_id::TEXT,
      format('Order %s (%s)', v_order_id::TEXT, v_order_source),
      COALESCE(v_actor_id, v_user_id)
    );
  END LOOP;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'shipping_fee', v_shipping_fee,
    'vat_amount', v_vat_amount,
    'total_amount', v_total_amount,
    'status', v_status,
    'payment_method', v_payment_method,
    'coupon_code', v_applied_coupon_code,
    'items', v_order_items
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. Idempotent bKash Payment Completion RPC
CREATE OR REPLACE FUNCTION public.complete_bkash_payment(
  p_order_id UUID,
  p_bkash_payment_id TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_points INTEGER := 0;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_id;
  END IF;

  IF v_order.payment_status = 'Completed' THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'already_completed', TRUE,
      'order_id', v_order.id,
      'email', v_order.email,
      'full_name', v_order.full_name,
      'subtotal', v_order.subtotal,
      'total_amount', v_order.total_amount
    );
  END IF;

  v_points := CASE
    WHEN v_order.user_id IS NOT NULL THEN FLOOR(COALESCE(v_order.total_amount, 0) / 100)::INTEGER
    ELSE 0
  END;

  UPDATE public.orders
  SET
    payment_status = 'Completed',
    status = CASE WHEN status = 'Awaiting Payment' THEN 'Pending' ELSE status END,
    bkash_payment_id = COALESCE(NULLIF(p_bkash_payment_id, ''), bkash_payment_id),
    loyalty_points_awarded = CASE WHEN v_points > 0 THEN TRUE ELSE loyalty_points_awarded END,
    loyalty_points_amount = CASE WHEN v_points > 0 THEN v_points ELSE loyalty_points_amount END
  WHERE id = p_order_id
    AND payment_status <> 'Completed';

  IF v_order.user_id IS NOT NULL AND v_points > 0 AND NOT COALESCE(v_order.loyalty_points_awarded, FALSE) THEN
    UPDATE public.profiles
    SET loyalty_points = COALESCE(loyalty_points, 0) + v_points
    WHERE id = v_order.user_id;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'already_completed', FALSE,
    'order_id', v_order.id,
    'points_awarded', v_points,
    'email', v_order.email,
    'full_name', v_order.full_name,
    'subtotal', v_order.subtotal,
    'total_amount', v_order.total_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. Lifecycle Loyalty Trigger (COD Delivered award + Cancelled/Returned clawback)
CREATE OR REPLACE FUNCTION public.handle_orders_loyalty_lifecycle()
RETURNS TRIGGER AS $$
DECLARE
  v_points INTEGER := 0;
BEGIN
  -- COD (or unpaid-at-creation orders): award points once upon Delivered
  IF NEW.status = 'Delivered'
     AND OLD.status IS DISTINCT FROM 'Delivered'
     AND NEW.user_id IS NOT NULL
     AND NOT COALESCE(OLD.loyalty_points_awarded, FALSE)
     AND NOT COALESCE(NEW.loyalty_points_awarded, FALSE) THEN
    v_points := FLOOR(COALESCE(NEW.total_amount, 0) / 100)::INTEGER;
    IF v_points > 0 THEN
      UPDATE public.profiles
      SET loyalty_points = COALESCE(loyalty_points, 0) + v_points
      WHERE id = NEW.user_id;
      NEW.loyalty_points_awarded := TRUE;
      NEW.loyalty_points_amount := v_points;
    END IF;
  END IF;

  -- Claw back awarded loyalty points idempotently on Cancelled or Returned
  IF NEW.status IN ('Cancelled', 'Returned')
     AND OLD.status NOT IN ('Cancelled', 'Returned')
     AND COALESCE(OLD.loyalty_points_awarded, FALSE) = TRUE
     AND COALESCE(OLD.loyalty_points_amount, 0) > 0
     AND NEW.user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET loyalty_points = GREATEST(0, COALESCE(loyalty_points, 0) - OLD.loyalty_points_amount)
    WHERE id = NEW.user_id;
    NEW.loyalty_points_awarded := FALSE;
    NEW.loyalty_points_amount := 0;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS tr_orders_loyalty_lifecycle ON public.orders;
CREATE TRIGGER tr_orders_loyalty_lifecycle
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_orders_loyalty_lifecycle();

-- 7. Release Expired Unpaid bKash Orders (restores reserved stock & coupon usage)
CREATE OR REPLACE FUNCTION public.release_expired_unpaid_orders(p_minutes INTEGER DEFAULT 30)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_new_stock INTEGER;
  v_released_count INTEGER := 0;
BEGIN
  FOR v_order IN
    SELECT id, coupon_code
    FROM public.orders
    WHERE payment_method = 'bkash'
      AND payment_status IN ('Pending', 'Initiated')
      AND status = 'Awaiting Payment'
      AND created_at < NOW() - make_interval(mins => GREATEST(1, p_minutes))
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.orders
    SET status = 'Cancelled',
        payment_status = 'Expired'
    WHERE id = v_order.id;

    FOR v_item IN
      SELECT product_id, quantity
      FROM public.order_items
      WHERE order_id = v_order.id
    LOOP
      UPDATE public.products
      SET stock = COALESCE(stock, 0) + v_item.quantity
      WHERE id = v_item.product_id
      RETURNING stock INTO v_new_stock;

      IF FOUND THEN
        INSERT INTO public.stock_movements (
          product_id,
          delta,
          balance_after,
          movement_type,
          reference_id,
          notes
        ) VALUES (
          v_item.product_id,
          v_item.quantity,
          v_new_stock,
          'adjustment',
          v_order.id::TEXT,
          format('Released expired unpaid bKash order (%s mins)', p_minutes)
        );
      END IF;
    END LOOP;

    IF v_order.coupon_code IS NOT NULL THEN
      UPDATE public.coupons
      SET used_count = GREATEST(0, COALESCE(used_count, 0) - 1)
      WHERE upper(code) = upper(v_order.coupon_code);
    END IF;

    v_released_count := v_released_count + 1;
  END LOOP;

  RETURN jsonb_build_object('success', TRUE, 'released_count', v_released_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 8. Cancel & Restock a Single Failed bKash Order Atomically
CREATE OR REPLACE FUNCTION public.cancel_failed_bkash_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'bKash payment failed'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_new_stock INTEGER;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'Order not found');
  END IF;

  IF v_order.payment_status = 'Completed' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'Cannot cancel a completed payment');
  END IF;

  IF v_order.status = 'Cancelled' THEN
    RETURN jsonb_build_object('success', TRUE, 'already_cancelled', TRUE);
  END IF;

  UPDATE public.orders
  SET status = 'Cancelled',
      payment_status = 'Failed'
  WHERE id = p_order_id;

  FOR v_item IN
    SELECT product_id, quantity
    FROM public.order_items
    WHERE order_id = p_order_id
  LOOP
    UPDATE public.products
    SET stock = COALESCE(stock, 0) + v_item.quantity
    WHERE id = v_item.product_id
    RETURNING stock INTO v_new_stock;

    IF FOUND THEN
      INSERT INTO public.stock_movements (
        product_id,
        delta,
        balance_after,
        movement_type,
        reference_id,
        notes
      ) VALUES (
        v_item.product_id,
        v_item.quantity,
        v_new_stock,
        'adjustment',
        p_order_id::TEXT,
        p_reason
      );
    END IF;
  END LOOP;

  IF v_order.coupon_code IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = GREATEST(0, COALESCE(used_count, 0) - 1)
    WHERE upper(code) = upper(v_order.coupon_code);
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'order_id', p_order_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

