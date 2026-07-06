-- 1. Add status column to reviews table
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected'));

-- Auto-approve existing reviews so they don't disappear
UPDATE public.reviews SET status = 'approved' WHERE status IS NULL OR status = 'pending';

-- 2. Update RLS policies for reviews to respect moderation status
DROP POLICY IF EXISTS "Reviews viewable by everyone." ON public.reviews;

-- Anyone can see APPROVED reviews.
-- Authors can see their OWN pending/rejected reviews.
-- Admins can see ALL reviews.
CREATE POLICY "Reviews viewable by everyone." 
ON public.reviews FOR SELECT 
USING (
  status = 'approved' OR 
  (auth.uid() = user_id) OR
  public.is_admin()
);
