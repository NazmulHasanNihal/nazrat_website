-- Schema v25: Dynamic SEO Metadata Overrides
-- Allows admins to override SEO Title and Description for specific routes

CREATE TABLE public.seo_metadata (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  path TEXT NOT NULL UNIQUE, -- The exact URL path (e.g. '/collections/bridal' or '/about')
  title TEXT, -- The override title
  description TEXT, -- The override description
  keywords TEXT, -- Comma separated keywords
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Turn on RLS
ALTER TABLE public.seo_metadata ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access on seo_metadata"
  ON public.seo_metadata FOR SELECT
  USING (true);

-- Allow admin full access
CREATE POLICY "Allow admin full access on seo_metadata"
  ON public.seo_metadata FOR ALL
  USING (public.is_admin());

-- Create a trigger function for updated_at
CREATE OR REPLACE FUNCTION public.update_seo_metadata_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create a trigger for updated_at
DROP TRIGGER IF EXISTS handle_seo_metadata_updated_at ON public.seo_metadata;
CREATE TRIGGER handle_seo_metadata_updated_at
  BEFORE UPDATE ON public.seo_metadata
  FOR EACH ROW
  EXECUTE FUNCTION public.update_seo_metadata_updated_at();

-- Insert some default seeds for demonstration
INSERT INTO public.seo_metadata (path, title, description, keywords)
VALUES 
  ('/collections/bridal', 'Bridal Elegance 2026 | NAZRAT Luxury', 'Discover the exclusive 2026 bridal collection by NAZRAT. Hand-crafted, gold-threaded luxury attire for your special day.', 'bridal, wedding dress, luxury bridal, nazrat wedding'),
  ('/about', 'Our Heritage | NAZRAT - Vision of Beauty', 'Learn about the legacy, craftsmanship, and vision behind NAZRAT. Redefining modern modesty and luxury in Bangladesh.', 'about nazrat, luxury brand bd, modest fashion history')
ON CONFLICT (path) DO NOTHING;
