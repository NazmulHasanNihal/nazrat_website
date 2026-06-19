-- 1. Create Categories Table if it doesn't exist (Fix for missing relation error)
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    image_url TEXT,
    is_mega BOOLEAN DEFAULT false,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Turn on RLS for categories
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Allow public read access to categories
CREATE POLICY "Categories viewable by everyone."
ON public.categories FOR SELECT
USING (true);

-- Allow admins full access to categories
CREATE POLICY "Admins have full access to categories."
ON public.categories FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- 2. Add menu_data column
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS menu_data JSONB;

-- Insert initial data for categories if they don't exist
INSERT INTO public.categories (title, slug, is_mega, menu_data, order_index)
VALUES 
  ('Clothing', 'clothing', true, '{
    "groups": [
      {
        "title": "Traditional & Festive",
        "items": ["Three Piece", "Two Piece", "Shalwar Kameez", "Saree", "Blouse", "Unstitched Fabrics"]
      },
      {
        "title": "Fusion & Western Tops",
        "items": ["Kurtis & Kurtas", "Frock", "Kaftan", "Tops & T-Shirts", "Co-ord Sets"]
      },
      {
        "title": "Modest Wear & Layering",
        "items": ["Abayas & Gowns", "Inner Long Dresses", "Shrugs & Kotis", "Poncho"]
      },
      {
        "title": "Bottoms",
        "items": ["Pants", "Palazzos & Leggings", "Skirts", "Denim & Jeans"]
      },
      {
        "title": "Essentials & Seasonal",
        "items": ["Nightwear", "Inner Slips & Camisoles", "Outerwear & Sweaters"]
      }
    ]
  }'::jsonb, 1),

  ('Jewellery', 'jewellery', false, '{
    "items": [
      "Earrings & Jhumkas",
      "Necklaces & Pendants",
      "Chokers & Heavy Sets",
      "Bangles & Traditional Churis",
      "Bracelets",
      "Rings",
      "Anklets & Payels",
      "Nose Pins & Naths"
    ]
  }'::jsonb, 2),

  ('Shoes', 'shoes', false, '{
    "items": [
      "Traditional Juttis & Nagras",
      "Party Heels & Stilettos",
      "Casual Flats & Sandals",
      "Mules & Slides",
      "Wedges & Platforms",
      "Socks & Stockings"
    ]
  }'::jsonb, 3),

  ('Fragrance', 'fragrance', false, '{
    "items": [
      "Perfume (EDP / EDT)",
      "Body Mist & Body Spray",
      "Attar & Concentrated Oils",
      "Scented Candles & Room Diffusers"
    ]
  }'::jsonb, 4),

  ('Accessories', 'accessories', true, '{
    "groups": [
      {
        "title": "Modest Care Utilities",
        "items": [
          "Hijabs",
          "Scarves",
          "Ornas & Dupattas",
          "Shawls",
          "Hijab Caps & Bands",
          "Hijab Pins & Brooches"
        ]
      },
      {
        "title": "Bags & Accents",
        "items": [
          "Clutches & Potli Bags",
          "Handbags & Totes",
          "Hair Bands & Clips",
          "Scrunchies",
          "Fashion Belts",
          "Sunglasses"
        ]
      }
    ]
  }'::jsonb, 5),

  ('Self-Care', 'self-care', true, '{
    "groups": [
      {
        "title": "Skincare",
        "items": [
          "Cleanser & Face Wash",
          "Toner & Face Mist",
          "Serum & Essence",
          "Moisturizer & Day/Night Cream",
          "Sun Protection / Sunscreen",
          "Eye Care (Eye Creams & Patches)",
          "Lip Care (Balms & Scrubs)",
          "Mask & Pack (Sheet & Clay Masks)",
          "Scrub & Exfoliator (Face)"
        ]
      },
      {
        "title": "Haircare",
        "items": [
          "Shampoo",
          "Conditioner",
          "Hair Mask & Deep Treatment",
          "Hair Oil",
          "Hair Serum & Leave-in Cream",
          "Hair Color",
          "Hair Styling (Gels, Waxes, Sprays)"
        ]
      },
      {
        "title": "Makeup & Cosmetics",
        "items": [
          "Face Makeup (Foundation, Concealer, Compact)",
          "Eye Makeup (Mascara, Eyeliner, Eyeshadow)",
          "Lip Makeup (Lipsticks, Tints, Gloss)",
          "Nail Polish & Care",
          "Makeup Brushes & Tools",
          "Makeup Remover & Micellar Water"
        ]
      },
      {
        "title": "Bath & Body",
        "items": [
          "Body Wash & Shower Gel",
          "Body Lotion & Body Butter",
          "Body Scrub & Exfoliator (Body)",
          "Hand & Foot Care (Creams & Scrubs)",
          "Body Oil & Massagers",
          "Deodorant & Roll-on"
        ]
      },
      {
        "title": "Tools & Personal Hygiene",
        "items": [
          "Facial Rollers & Gua Sha",
          "Hair Tools (Dryers, Straighteners)",
          "Trimmers & Shavers",
          "Sanitary Pads & Liners",
          "Intimate Care Products"
        ]
      }
    ]
  }'::jsonb, 6)
ON CONFLICT (slug) DO UPDATE 
SET menu_data = EXCLUDED.menu_data, is_mega = EXCLUDED.is_mega;
