-- Nazrat Schema V4: Gamification & Avatars
-- Run this in your Supabase SQL Editor

-- 1. Add avatar_url to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. Storage Setup Instructions (Manual Step for User)
-- The user must go to the Supabase Dashboard:
-- -> Storage -> Create a new bucket named 'avatars'
-- -> Make it Public
-- -> Go to Policies -> Create a policy for 'avatars' bucket:
--    "Give users access to their own folder"
--    Action: SELECT, INSERT, UPDATE
--    Target roles: authenticated
--    USING expression: (bucket_id = 'avatars')
--    WITH CHECK expression: (bucket_id = 'avatars')

-- Optionally, if running as superuser, policies can be created here:
-- Note: Storage policies depend on the storage schema. We will rely on manual bucket creation.
