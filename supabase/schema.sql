-- Supabase PostgreSQL Schema for Nazrat

-- Create products table
CREATE TABLE products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  price TEXT NOT NULL, -- Storing as TEXT for formatting like '৳ 3,200', or you could use NUMERIC and format in UI
  description TEXT,
  image_url TEXT,
  sku TEXT UNIQUE,
  tag TEXT,
  material TEXT,
  in_stock BOOLEAN DEFAULT true
);

-- Enable Row Level Security
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Allow public read access to products
CREATE POLICY "Allow public read access on products"
  ON products FOR SELECT
  USING (true);

-- Insert mock data so the website works immediately after setup
INSERT INTO products (slug, title, price, description, image_url, sku, tag, material, in_stock) VALUES
('aarong-cotton-pink', 'Aarong Cotton Pink', '2450', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1610419363520-21a1f0a2ba89?q=80&w=800&auto=format&fit=crop', 'NZR-AAR-01', 'New Arrival', 'Cotton', true),
('kalamkari-blue', 'Kalamkari Blue', '2800', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1583391733958-d25e07fac04f?q=80&w=800&auto=format&fit=crop', 'NZR-KAL-01', 'Bestseller', 'Cotton', true),
('chunri-batik', 'Chunri Batik', '3200', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop', 'NZR-CHU-01', NULL, 'Cotton', true),
('georgette-emerald', 'Georgette Emerald', '4500', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=800&auto=format&fit=crop', 'NZR-GEO-01', 'Premium', 'Georgette', true),
('muslin-white', 'Muslin White Elegance', '5500', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1596455607563-ad6193f76b17?q=80&w=800&auto=format&fit=crop', 'NZR-MUS-01', NULL, 'Muslin', true),
('silk-maroon', 'Raw Silk Maroon', '6200', 'Experience the ultimate comfort and elegance with our premium unstitched collection.', 'https://images.unsplash.com/photo-1583391733975-c9a929112443?q=80&w=800&auto=format&fit=crop', 'NZR-SIL-01', 'Wedding', 'Silk', true);
