-- Add stock and allow_preorder columns to products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 10;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN DEFAULT FALSE;
