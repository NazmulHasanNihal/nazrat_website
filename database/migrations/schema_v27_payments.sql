-- Nazrat Schema v27: Payment Gateway Support (bKash + COD)
-- Run this in your Supabase SQL Editor (or apply via migration tool).

-- 1. Add bKash payment tracking columns to orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS bkash_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'Pending';

-- 2. Fix coupon column name mismatch.
--    The checkout code reads `discount_value` / `discount_amount` but the
--    coupons table was created with `discount_amount`. Standardize on
--    `discount_amount` (already the real column) and ensure the Edge
--    Function + frontend use it. No rename needed; this file just
--    documents the canonical column. If you created coupons with a
--    `discount_value` column by mistake, uncomment the safe rename:
-- ALTER TABLE public.coupons RENAME COLUMN discount_value TO discount_amount;

-- 3. Index for faster bKash lookups
CREATE INDEX IF NOT EXISTS idx_orders_bkash_payment_id
  ON public.orders (bkash_payment_id);
