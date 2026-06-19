-- Create Coupons Table
CREATE TABLE IF NOT EXISTS public.coupons (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL DEFAULT 'percentage', -- 'percentage' or 'fixed'
    discount_amount DECIMAL(10,2) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    usage_limit INTEGER,
    used_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Turn on RLS
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Allow public read access (so checkout can verify coupon code)
CREATE POLICY "Coupons are viewable by everyone"
ON public.coupons FOR SELECT
USING (true);

-- Allow admins full access
CREATE POLICY "Admins have full access to coupons"
ON public.coupons FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);
