-- Nazrat Schema V5: Social Links in Store Settings
-- Run this in your Supabase SQL Editor

-- 1. Add social_links JSONB column to store_settings table
ALTER TABLE public.store_settings 
ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{"facebook": "", "instagram": "", "threads": "", "tiktok": "", "email": ""}'::jsonb;

-- 2. Populate default values for existing rows
UPDATE public.store_settings 
SET social_links = '{"facebook": "", "instagram": "", "threads": "", "tiktok": "", "email": ""}'::jsonb 
WHERE social_links IS NULL;
