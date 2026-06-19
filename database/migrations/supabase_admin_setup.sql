-- 1. Create Posts Table
CREATE TABLE IF NOT EXISTS public.posts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL,
    image_url TEXT,
    content TEXT,
    status TEXT DEFAULT 'Draft',
    author TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Turn on RLS for posts
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

-- Allow public read access to published posts
CREATE POLICY "Public profiles are viewable by everyone."
ON public.posts FOR SELECT
USING (status = 'Published');

-- Allow admins full access to posts
CREATE POLICY "Admins have full access to posts."
ON public.posts FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- 2. Create Store Settings Table
CREATE TABLE IF NOT EXISTS public.store_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    announcement_text TEXT,
    maintenance_mode BOOLEAN DEFAULT false,
    show_whats_new BOOLEAN DEFAULT true,
    hero_sliders JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()),
    -- Ensure only one row exists
    CONSTRAINT store_settings_id_check CHECK (id = 1)
);

-- Insert default settings row if it doesn't exist
INSERT INTO public.store_settings (id, announcement_text)
VALUES (1, '🎉 FREE NATIONWIDE SHIPPING ON ORDERS OVER 5000 TAKA 🎉')
ON CONFLICT (id) DO NOTHING;

-- Turn on RLS for store_settings
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Allow public read access to store settings
CREATE POLICY "Store settings viewable by everyone."
ON public.store_settings FOR SELECT
USING (true);

-- Allow admins full access to store settings
CREATE POLICY "Admins have full access to store settings."
ON public.store_settings FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);
