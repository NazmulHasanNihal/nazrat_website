-- Nazrat Schema V5: Social Links in Store Settings
-- Run this in your Supabase SQL Editor

-- 1. Add social_links JSONB column to store_settings table
ALTER TABLE public.store_settings 
ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{"facebook": "https://www.facebook.com/nazratshop", "instagram": "https://www.instagram.com/nazratshop", "threads": "https://www.threads.com/@nazratshop", "tiktok": "https://www.tiktok.com/@nazratshop", "email": "nazratshop@gmail.com"}'::jsonb;

-- 2. Populate default values for existing rows
UPDATE public.store_settings 
SET social_links = '{"facebook": "https://www.facebook.com/nazratshop", "instagram": "https://www.instagram.com/nazratshop", "threads": "https://www.threads.com/@nazratshop", "tiktok": "https://www.tiktok.com/@nazratshop", "email": "nazratshop@gmail.com"}'::jsonb 
WHERE social_links IS NULL;
