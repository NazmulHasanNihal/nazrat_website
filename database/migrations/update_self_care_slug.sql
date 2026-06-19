-- Permanent migration script to update the 'Self-Care' category slug in the database
-- Run this in your Supabase SQL Editor:

-- 1. Update the 'Self-Care' slug to 'self-care' if it is still 'selfCare'
UPDATE public.categories 
SET slug = 'self-care' 
WHERE slug = 'selfCare';

-- 2. Update any existing products that were under 'selfCare' to 'self-care'
UPDATE public.products 
SET category = 'self-care' 
WHERE category = 'selfCare';
