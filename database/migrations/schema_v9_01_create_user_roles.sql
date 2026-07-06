-- 1. Create user_roles table to store who is an admin
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin', 'customer')) DEFAULT 'customer'
);

-- 2. Turn on RLS for the roles table
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Anyone can read user roles (so the app can check if someone is an admin)
DROP POLICY IF EXISTS "Allow anyone to read user roles" ON public.user_roles;
CREATE POLICY "Allow anyone to read user roles"
ON public.user_roles FOR SELECT
USING (true);

-- Note: Only the Service Role (Supabase Dashboard) can INSERT or UPDATE roles.
-- Regular users cannot promote themselves to admin.
