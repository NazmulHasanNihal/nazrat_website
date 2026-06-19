-- Add sub_category column to the products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sub_category TEXT;
