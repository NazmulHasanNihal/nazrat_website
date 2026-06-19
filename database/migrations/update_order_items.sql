-- Add 'variant' column to order_items to track Size and Color
ALTER TABLE public.order_items 
ADD COLUMN IF NOT EXISTS variant TEXT;
