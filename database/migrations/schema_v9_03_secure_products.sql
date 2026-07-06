-- Apply Row Level Security to the Products Table
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Everyone can read products
DROP POLICY IF EXISTS "Public products are viewable by everyone." ON public.products;
CREATE POLICY "Public products are viewable by everyone."
ON public.products FOR SELECT
USING (true); 

-- Only admins can insert products
DROP POLICY IF EXISTS "Only admins can insert products." ON public.products;
CREATE POLICY "Only admins can insert products."
ON public.products FOR INSERT
WITH CHECK (public.is_admin());

-- Only admins can update products
DROP POLICY IF EXISTS "Only admins can update products." ON public.products;
CREATE POLICY "Only admins can update products."
ON public.products FOR UPDATE
USING (public.is_admin()) 
WITH CHECK (public.is_admin());

-- Only admins can delete products
DROP POLICY IF EXISTS "Only admins can delete products." ON public.products;
CREATE POLICY "Only admins can delete products."
ON public.products FOR DELETE
USING (public.is_admin());
