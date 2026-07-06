-- schema_v18_wishlist.sql
-- Create wishlist table to store user's favorite products

CREATE TABLE IF NOT EXISTS public.wishlists (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, product_id)
);

-- Enable RLS
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;

-- Policies for Wishlists
-- Users can view their own wishlists
CREATE POLICY "Users can view own wishlists"
ON public.wishlists FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own wishlists
CREATE POLICY "Users can insert own wishlists"
ON public.wishlists FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own wishlists
CREATE POLICY "Users can delete own wishlists"
ON public.wishlists FOR DELETE
USING (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON public.wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_product_id ON public.wishlists(product_id);
