-- Create bundles table for Dynamic Bundles (Upselling)
CREATE TABLE IF NOT EXISTS public.bundles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    primary_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    bundle_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    discount_percentage NUMERIC NOT NULL DEFAULT 10,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- RLS
ALTER TABLE public.bundles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Bundles viewable by everyone."
ON public.bundles FOR SELECT USING (true);

CREATE POLICY "Admins have full access to bundles."
ON public.bundles FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- Insert a sample bundle (Midnight Elegance Saree + Kundan Pearl Choker)
INSERT INTO public.bundles (title, description, primary_product_id, bundle_product_id, discount_percentage, active)
VALUES (
    'The Royal Midnight Look', 
    'Complete your stunning evening look with this matching Kundan Pearl Choker. Get 15% off the choker when bought together.', 
    'saree-midnight', 
    'jewellery-choker', 
    15.0, 
    true
)
ON CONFLICT DO NOTHING;
