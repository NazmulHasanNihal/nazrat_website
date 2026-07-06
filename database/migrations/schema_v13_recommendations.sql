-- Add related_product_ids to products table for ERP-driven smart recommendations
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS related_product_ids TEXT[] DEFAULT '{}';
