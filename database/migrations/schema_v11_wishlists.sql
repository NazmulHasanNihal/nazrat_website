-- 1. Create wishlists table
CREATE TABLE IF NOT EXISTS public.wishlists (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES public.products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, product_id)
);

-- 2. Enable RLS
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;

-- 3. Policies
-- Users can only read their own wishlists
CREATE POLICY "Users can view their own wishlists"
ON public.wishlists FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own wishlists
CREATE POLICY "Users can insert into their own wishlists"
ON public.wishlists FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own wishlists
CREATE POLICY "Users can delete their own wishlists"
ON public.wishlists FOR DELETE
USING (auth.uid() = user_id);
