-- Migration: v8_reviews
-- Description: Create reviews table and RLS policies

CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id TEXT REFERENCES public.products(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT NOT NULL,
    content TEXT,
    author_name TEXT NOT NULL,
    is_verified_purchase BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Allow public read access (anyone can view reviews)
CREATE POLICY "Enable read access for all users" ON public.reviews
    FOR SELECT USING (true);

-- Allow authenticated users to insert reviews
-- Note: We allow any authenticated user to leave a review. 
-- The user_id is enforced to be their own auth.uid().
CREATE POLICY "Enable insert for authenticated users only" ON public.reviews
    FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

-- Allow admins to delete or update any review (moderation)
CREATE POLICY "Enable update for admins" ON public.reviews
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
    );

CREATE POLICY "Enable delete for admins" ON public.reviews
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
    );

-- Allow users to delete or update their OWN reviews
CREATE POLICY "Enable update for users based on user_id" ON public.reviews
    FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Enable delete for users based on user_id" ON public.reviews
    FOR DELETE
    USING (auth.uid() = user_id);
