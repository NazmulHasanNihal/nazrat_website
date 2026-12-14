-- ============================================================================
-- schema_v30_erp_hub.sql
-- Phase 5: Unified ERP Hub, Granular Staff RBAC, Packaging BOM, Suppliers &
-- Wholesale COGS, BD Courier Shipments, Financial Ledger, & External Bridge.
-- Apply in Supabase SQL Editor AFTER schema_v29_atomic_checkout.sql.
-- ============================================================================

-- 1. Granular Staff Role Support (founder, order_moderator, packer, accountant)
-- Keep `is_admin()` returning TRUE for all active staff/admin roles so existing
-- admin tables keep working while financial/COGS tables apply stricter role checks.
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS staff_role TEXT NOT NULL DEFAULT 'founder',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_staff_role_check'
  ) THEN
    ALTER TABLE public.user_roles
      ADD CONSTRAINT user_roles_staff_role_check
      CHECK (staff_role IN ('founder', 'order_moderator', 'packer', 'accountant'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_staff_role()
RETURNS TEXT AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT staff_role INTO v_role
  FROM public.user_roles
  WHERE user_id = auth.uid()
    AND role = 'admin'
    AND COALESCE(is_active, TRUE) = TRUE
  LIMIT 1;
  RETURN v_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.has_staff_role(p_roles TEXT[])
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'
      AND COALESCE(is_active, TRUE) = TRUE
      AND staff_role = ANY(p_roles)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. ERP Scoped API Keys
CREATE TABLE IF NOT EXISTS public.erp_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes TEXT[] NOT NULL DEFAULT ARRAY['orders:read', 'orders:write', 'inventory:write', 'products:sync'],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.erp_api_keys ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "founder_manage_erp_api_keys" ON public.erp_api_keys;
CREATE POLICY "founder_manage_erp_api_keys" ON public.erp_api_keys
  FOR ALL USING (public.has_staff_role(ARRAY['founder']))
  WITH CHECK (public.has_staff_role(ARRAY['founder']));

-- 3. ERP Outbound Webhook Subscriptions & Deliveries
CREATE TABLE IF NOT EXISTS public.erp_webhook_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  target_url TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  signing_secret_enc TEXT,
  events TEXT[] NOT NULL DEFAULT ARRAY['order.created', 'order.status_changed', 'inventory.updated', 'inventory.out_of_stock'],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.erp_webhook_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "founder_manage_erp_webhooks" ON public.erp_webhook_subscriptions;
CREATE POLICY "founder_manage_erp_webhooks" ON public.erp_webhook_subscriptions
  FOR ALL USING (public.has_staff_role(ARRAY['founder']))
  WITH CHECK (public.has_staff_role(ARRAY['founder']));

CREATE TABLE IF NOT EXISTS public.erp_webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.erp_webhook_subscriptions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  status_code INTEGER,
  response_body TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_erp_webhook_deliveries_created
  ON public.erp_webhook_deliveries (created_at DESC);

ALTER TABLE public.erp_webhook_deliveries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_read_erp_webhook_deliveries" ON public.erp_webhook_deliveries;
CREATE POLICY "admin_read_erp_webhook_deliveries" ON public.erp_webhook_deliveries
  FOR ALL USING (public.has_staff_role(ARRAY['founder']))
  WITH CHECK (public.has_staff_role(ARRAY['founder']));

-- 4. Packaging Materials & BOM Recipes
CREATE TABLE IF NOT EXISTS public.packaging_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  unit_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  current_stock INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER NOT NULL DEFAULT 25,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.packaging_materials ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff_read_packaging_materials" ON public.packaging_materials;
CREATE POLICY "staff_read_packaging_materials" ON public.packaging_materials
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "staff_write_packaging_materials" ON public.packaging_materials;
CREATE POLICY "staff_write_packaging_materials" ON public.packaging_materials
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'packer']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'packer']));

CREATE TABLE IF NOT EXISTS public.packaging_recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_name TEXT NOT NULL UNIQUE,
  min_order_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.packaging_recipes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff_read_packaging_recipes" ON public.packaging_recipes;
CREATE POLICY "staff_read_packaging_recipes" ON public.packaging_recipes
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "staff_write_packaging_recipes" ON public.packaging_recipes;
CREATE POLICY "staff_write_packaging_recipes" ON public.packaging_recipes
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'packer']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'packer']));

-- Seed default packaging materials & recipes idempotently
INSERT INTO public.packaging_materials (name, sku, unit_cost, current_stock, low_stock_threshold)
VALUES
  ('Emerald Frosted Poly Mailer', 'PKG-BAG-01', 18, 250, 40),
  ('Silk Tissue Wrap Sheet', 'PKG-TIS-01', 8, 500, 80),
  ('Gold Foil Thank You Card', 'PKG-CRD-01', 12, 400, 60),
  ('Brand Dragonfly Seal Sticker', 'PKG-STK-01', 4, 800, 100),
  ('Embossed Rigid Couture Box', 'PKG-BOX-01', 115, 90, 20),
  ('Satin Emerald Ribbon (1m)', 'PKG-RIB-01', 22, 180, 30),
  ('Protective Bubble Sleeve', 'PKG-BUB-01', 14, 220, 40)
ON CONFLICT (sku) DO NOTHING;

-- 5. Suppliers & Wholesale Purchase Orders
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location TEXT,
  phone TEXT,
  notes TEXT,
  due_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "finance_manage_suppliers" ON public.suppliers;
CREATE POLICY "finance_manage_suppliers" ON public.suppliers
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'accountant']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'accountant']));

CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  po_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'ordered' CHECK (status IN ('draft', 'ordered', 'received', 'cancelled')),
  total_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  received_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "finance_manage_purchase_orders" ON public.purchase_orders;
CREATE POLICY "finance_manage_purchase_orders" ON public.purchase_orders
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'accountant']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'accountant']));

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0)
);

ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "finance_manage_po_items" ON public.purchase_order_items;
CREATE POLICY "finance_manage_po_items" ON public.purchase_order_items
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'accountant']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'accountant']));

-- 6. Courier Shipments & COD Payouts
CREATE TABLE IF NOT EXISTS public.courier_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('steadfast', 'pathao', 'paperfly', 'manual')),
  consignment_id TEXT,
  tracking_code TEXT,
  cod_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_review',
  is_settled BOOLEAN NOT NULL DEFAULT FALSE,
  raw_response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courier_shipments_order ON public.courier_shipments (order_id);
CREATE INDEX IF NOT EXISTS idx_courier_shipments_consignment ON public.courier_shipments (consignment_id);

ALTER TABLE public.courier_shipments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ops_manage_courier_shipments" ON public.courier_shipments;
CREATE POLICY "ops_manage_courier_shipments" ON public.courier_shipments
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.courier_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('steadfast', 'pathao', 'paperfly', 'manual')),
  reference_no TEXT NOT NULL,
  amount_received NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipment_ids UUID[] DEFAULT '{}',
  settled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.courier_payouts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "finance_manage_courier_payouts" ON public.courier_payouts;
CREATE POLICY "finance_manage_courier_payouts" ON public.courier_payouts
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'accountant']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'accountant']));

-- 7. Financial Ledger (strictly restricted to founder & accountant)
CREATE TABLE IF NOT EXISTS public.financial_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type TEXT NOT NULL CHECK (
    entry_type IN (
      'revenue', 'cogs', 'packaging', 'delivery', 'gateway_fee',
      'ad_spend', 'operating_expense', 'cod_settlement'
    )
  ),
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  amount_bdt NUMERIC(12,2) NOT NULL DEFAULT 0,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  reference TEXT,
  notes TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_financial_ledger_occurred ON public.financial_ledger (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_financial_ledger_type ON public.financial_ledger (entry_type);

ALTER TABLE public.financial_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "finance_manage_ledger" ON public.financial_ledger;
CREATE POLICY "finance_manage_ledger" ON public.financial_ledger
  FOR ALL USING (public.has_staff_role(ARRAY['founder', 'accountant']))
  WITH CHECK (public.has_staff_role(ARRAY['founder', 'accountant']));

-- 8. Marketing Inventory Feed (n8n / ad automation sync)
CREATE TABLE IF NOT EXISTS public.inventory_feed (
  product_id TEXT PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT,
  title TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  is_sellable BOOLEAN NOT NULL DEFAULT TRUE,
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.inventory_feed ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_inventory_feed" ON public.inventory_feed;
CREATE POLICY "public_read_inventory_feed" ON public.inventory_feed FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "admin_write_inventory_feed" ON public.inventory_feed;
CREATE POLICY "admin_write_inventory_feed" ON public.inventory_feed
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. Atomic RPC: Pack Order with BOM Packaging Deduction
CREATE OR REPLACE FUNCTION public.pack_order_with_bom(
  p_order_id UUID,
  p_recipe_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_recipe RECORD;
  v_item JSONB;
  v_mat_id UUID;
  v_mat_sku TEXT;
  v_qty INTEGER;
  v_mat RECORD;
  v_packaging_cost NUMERIC := 0;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_id;
  END IF;

  SELECT * INTO v_recipe FROM public.packaging_recipes WHERE id = p_recipe_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Packaging recipe not found: %', p_recipe_id;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_recipe.items) AS elems(value)
  LOOP
    v_mat_id := NULLIF(COALESCE(v_item->>'material_id', ''), '')::UUID;
    v_mat_sku := NULLIF(COALESCE(v_item->>'sku', ''), '');
    v_qty := GREATEST(1, COALESCE((v_item->>'qty')::INTEGER, (v_item->>'quantity')::INTEGER, 1));

    IF v_mat_id IS NOT NULL THEN
      SELECT * INTO v_mat FROM public.packaging_materials WHERE id = v_mat_id FOR UPDATE;
    ELSE
      SELECT * INTO v_mat FROM public.packaging_materials WHERE sku = v_mat_sku FOR UPDATE;
    END IF;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Packaging material not found in recipe.';
    END IF;

    IF v_mat.current_stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient packaging stock for "%". Available: %, Needed: %',
        v_mat.name, v_mat.current_stock, v_qty;
    END IF;

    UPDATE public.packaging_materials
    SET current_stock = current_stock - v_qty,
        updated_at = NOW()
    WHERE id = v_mat.id;

    v_packaging_cost := v_packaging_cost + (COALESCE(v_mat.unit_cost, 0) * v_qty);
  END LOOP;

  IF v_packaging_cost > 0 THEN
    INSERT INTO public.financial_ledger (entry_type, direction, amount_bdt, order_id, reference, notes)
    VALUES ('packaging', 'out', v_packaging_cost, p_order_id, v_recipe.tier_name,
      format('BOM packaging for order %s', p_order_id::TEXT));
  END IF;

  UPDATE public.orders
  SET status = 'Packed'
  WHERE id = p_order_id;

  INSERT INTO public.audit_logs (admin_id, action, entity, entity_id, detail)
  VALUES (p_actor_id, 'pack-order-bom', 'order', p_order_id::TEXT,
    format('Packed with recipe %s (cost: ৳%s)', v_recipe.tier_name, v_packaging_cost));

  RETURN jsonb_build_object(
    'success', TRUE,
    'order_id', p_order_id,
    'recipe', v_recipe.tier_name,
    'packaging_cost', v_packaging_cost
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 10. Atomic RPC: Process Order RTO (Return to Origin)
CREATE OR REPLACE FUNCTION public.process_order_rto(
  p_order_id UUID,
  p_return_fee NUMERIC DEFAULT 0,
  p_restock BOOLEAN DEFAULT TRUE,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_new_stock INTEGER;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_id;
  END IF;

  IF v_order.status = 'Returned' THEN
    RETURN jsonb_build_object('success', TRUE, 'already_returned', TRUE, 'order_id', p_order_id);
  END IF;

  -- Updating status to 'Returned' also invokes tr_orders_loyalty_lifecycle to claw back points
  UPDATE public.orders
  SET status = 'Returned'
  WHERE id = p_order_id;

  IF p_restock THEN
    FOR v_item IN SELECT product_id, quantity FROM public.order_items WHERE order_id = p_order_id
    LOOP
      UPDATE public.products
      SET stock = COALESCE(stock, 0) + v_item.quantity
      WHERE id = v_item.product_id
      RETURNING stock INTO v_new_stock;

      IF FOUND THEN
        INSERT INTO public.stock_movements (
          product_id, delta, balance_after, movement_type, reference_id, notes, actor_id
        ) VALUES (
          v_item.product_id, v_item.quantity, v_new_stock, 'return_rto',
          p_order_id::TEXT, 'RTO restock', p_actor_id
        );
      END IF;
    END LOOP;
  END IF;

  IF COALESCE(p_return_fee, 0) > 0 THEN
    INSERT INTO public.financial_ledger (entry_type, direction, amount_bdt, order_id, reference, notes)
    VALUES ('delivery', 'out', p_return_fee, p_order_id, 'RTO Return Fee',
      format('Courier return loss for order %s', p_order_id::TEXT));
  END IF;

  INSERT INTO public.audit_logs (admin_id, action, entity, entity_id, detail)
  VALUES (p_actor_id, 'process-rto', 'order', p_order_id::TEXT,
    format('RTO processed (restock=%s, fee=৳%s)', p_restock, COALESCE(p_return_fee, 0)));

  RETURN jsonb_build_object('success', TRUE, 'order_id', p_order_id, 'restocked', p_restock);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 11. Atomic RPC: Receive Purchase Order Stock & Update Unit Wholesale COGS
CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_po_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_po RECORD;
  v_item RECORD;
  v_new_stock INTEGER;
BEGIN
  SELECT * INTO v_po FROM public.purchase_orders WHERE id = p_po_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order not found: %', p_po_id;
  END IF;
  IF v_po.status = 'received' THEN
    RETURN jsonb_build_object('success', TRUE, 'already_received', TRUE);
  END IF;

  FOR v_item IN SELECT * FROM public.purchase_order_items WHERE purchase_order_id = p_po_id
  LOOP
    UPDATE public.products
    SET stock = COALESCE(stock, 0) + v_item.quantity,
        cost_price = v_item.unit_cost
    WHERE id = v_item.product_id
    RETURNING stock INTO v_new_stock;

    INSERT INTO public.stock_movements (
      product_id, delta, balance_after, movement_type, reference_id, notes, actor_id
    ) VALUES (
      v_item.product_id, v_item.quantity, COALESCE(v_new_stock, v_item.quantity),
      'purchase', v_po.po_number, format('Received PO %s @ ৳%s', v_po.po_number, v_item.unit_cost), p_actor_id
    );
  END LOOP;

  UPDATE public.purchase_orders
  SET status = 'received', received_at = NOW()
  WHERE id = p_po_id;

  IF v_po.total_cost > 0 THEN
    INSERT INTO public.financial_ledger (entry_type, direction, amount_bdt, reference, notes)
    VALUES ('cogs', 'out', v_po.total_cost, v_po.po_number, 'Wholesale inventory purchase');
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'po_id', p_po_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
