-- Apply Row Level Security to the Reviews Table
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Everyone can read reviews
DROP POLICY IF EXISTS "Reviews viewable by everyone." ON public.reviews;
CREATE POLICY "Reviews viewable by everyone." 
ON public.reviews FOR SELECT 
USING (true);

-- Authenticated users can write a review (assuming user_id matches their own auth.uid())
DROP POLICY IF EXISTS "Users can insert own reviews." ON public.reviews;
CREATE POLICY "Users can insert own reviews." 
ON public.reviews FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Admins can delete any review (for moderation)
DROP POLICY IF EXISTS "Admins can delete reviews." ON public.reviews;
CREATE POLICY "Admins can delete reviews." 
ON public.reviews FOR DELETE 
USING (public.is_admin());
