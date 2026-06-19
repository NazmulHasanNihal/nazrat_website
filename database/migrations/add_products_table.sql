-- 1. Create Products Table (if it doesn't exist)
CREATE TABLE IF NOT EXISTS public.products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    price NUMERIC NOT NULL,
    description TEXT,
    image_url TEXT,
    sku TEXT,
    category TEXT,
    is_new BOOLEAN DEFAULT false,
    colors TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Ensure all necessary columns exist (in case the table was created earlier without them)
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sku TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_new BOOLEAN DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS colors TEXT[];

-- Fix the ID column if it was previously set as a UUID, and handle the foreign key in order_items
ALTER TABLE public.order_items DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;
ALTER TABLE public.order_items ALTER COLUMN product_id TYPE TEXT USING product_id::text;

ALTER TABLE public.products ALTER COLUMN id DROP DEFAULT;
ALTER TABLE public.products ALTER COLUMN id TYPE TEXT USING id::text;

-- Drop legacy slug column if it exists since we are using 'id' as the text slug now
ALTER TABLE public.products DROP COLUMN IF EXISTS slug CASCADE;

ALTER TABLE public.order_items ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

-- Turn on RLS for products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Allow public read access to products
CREATE POLICY "Products viewable by everyone."
ON public.products FOR SELECT
USING (true);

-- Allow admins full access to products
CREATE POLICY "Admins have full access to products."
ON public.products FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- 2. Insert initial data for products
INSERT INTO public.products (id, title, price, description, image_url, sku, category, is_new, colors)
VALUES 
  ('saree-midnight', 'Midnight Elegance Saree', 4500, 'A stunning deep blue georgette saree with intricate silver zari work. Perfect for evening occasions.', 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop', 'NZR-SAR-001', 'clothing', true, ARRAY['bg-blue-900', 'bg-black']),
  ('kurtis-floral', 'Floral Summer Kurti', 2100, 'Lightweight cotton kurti with delicate hand-block floral prints. Comfortable and stylish.', 'https://images.unsplash.com/photo-1583391733958-d19f07c2cba7?q=80&w=800&auto=format&fit=crop', 'NZR-KUR-002', 'clothing', false, ARRAY['bg-pink-200', 'bg-white']),
  ('jewellery-choker', 'Kundan Pearl Choker', 3200, 'Traditional kundan choker set with pearl drops. Includes matching earrings.', 'https://images.unsplash.com/photo-1599643478514-4a4208a0d4c6?q=80&w=800&auto=format&fit=crop', 'NZR-JEW-001', 'jewellery', true, NULL),
  ('shoes-flats', 'Embellished Khussa', 1800, 'Handcrafted leather khussa with intricate beadwork and embroidery.', 'https://images.unsplash.com/photo-1603487742131-4160ec999306?q=80&w=800&auto=format&fit=crop', 'NZR-SHO-001', 'shoes', false, NULL),
  ('fragrance-oud', 'Premium Royal Oud', 5500, 'A long-lasting, luxurious oud fragrance with notes of amber and rose.', 'https://images.unsplash.com/photo-1592945403244-3281434ebaf1?q=80&w=800&auto=format&fit=crop', 'NZR-FRA-001', 'fragrance', true, NULL),
  ('saree-crimson', 'Crimson Silk Saree', 6000, 'Pure silk saree in vibrant crimson red with gold border. A classic choice.', 'https://images.unsplash.com/photo-1581044777550-4cfa60707c03?q=80&w=800&auto=format&fit=crop', 'NZR-SAR-002', 'clothing', true, ARRAY['bg-red-700', 'bg-red-900']),
  ('suit-embroidered', 'Embroidered 3-Piece Suit', 3800, 'Unstitched 3-piece suit with heavy embroidery on the neckline and dupatta.', 'https://images.unsplash.com/photo-1512413914564-16e7884d59bc?q=80&w=800&auto=format&fit=crop', 'NZR-SUI-001', 'clothing', false, ARRAY['bg-green-700', 'bg-teal-600']),
  ('accessories-bag', 'Leather Tote Bag', 4200, 'Spacious everyday tote bag made from premium genuine leather.', 'https://images.unsplash.com/photo-1584916201218-f4242ceb4809?q=80&w=800&auto=format&fit=crop', 'NZR-ACC-001', 'accessories', false, NULL)
ON CONFLICT (id) DO UPDATE 
SET 
  title = EXCLUDED.title,
  price = EXCLUDED.price,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  sku = EXCLUDED.sku,
  category = EXCLUDED.category,
  is_new = EXCLUDED.is_new,
  colors = EXCLUDED.colors;
