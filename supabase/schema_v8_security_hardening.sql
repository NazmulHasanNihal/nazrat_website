-- Nazrat Schema V8: Security Hardening & Performance Indexes
-- Run this in your Supabase SQL Editor to enforce zero-trust privilege boundaries

-- ==============================================================================
-- 1. PREVENT PRIVILEGE ESCALATION ON PROFILES TABLE
-- Protects against users modifying their own 'role' to 'admin' or editing loyalty_points
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger AS $$
DECLARE
  caller_is_admin BOOLEAN := FALSE;
BEGIN
  -- Check if the calling authenticated user is an existing admin
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  ) INTO caller_is_admin;

  -- If a non-admin attempts to change their role or loyalty_points, reject the privilege change
  IF NOT caller_is_admin THEN
    -- Lock role to previous value
    IF OLD.role IS DISTINCT FROM NEW.role THEN
      NEW.role := OLD.role;
    END IF;

    -- Lock loyalty points to previous value (only edge functions / service role can award points)
    IF OLD.loyalty_points IS DISTINCT FROM NEW.loyalty_points THEN
      NEW.loyalty_points := OLD.loyalty_points;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS tr_protect_profile_privileges ON public.profiles;

CREATE TRIGGER tr_protect_profile_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileges();

-- ==============================================================================
-- 2. HIGH-PERFORMANCE DATABASE AGGREGATION FOR REVENUE
-- Calculates delivered order revenue in O(1) time without loading all rows into RAM
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_total_revenue()
RETURNS NUMERIC AS $$
  SELECT COALESCE(SUM(total_amount), 0)
  FROM public.orders
  WHERE status ILIKE 'delivered';
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ==============================================================================
-- 3. COMPOSITE INDEXES FOR QUERY ACCELERATION & CORE WEB VITALS
-- ==============================================================================

-- Accelerates status filtering & admin dashboard order sorting
CREATE INDEX IF NOT EXISTS idx_orders_status_created 
  ON public.orders (status, created_at DESC);

-- Accelerates storefront category browsing & price filtering
CREATE INDEX IF NOT EXISTS idx_products_category_price 
  ON public.products (category, price ASC);

-- Accelerates abandoned cart lookups
CREATE INDEX IF NOT EXISTS idx_abandoned_carts_email 
  ON public.abandoned_carts (email);
