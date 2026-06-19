-- Set up Supabase Storage for Image Uploads

-- 1. Create a public bucket named 'uploads' if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Allow public access to view files
CREATE POLICY "Public Access" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'uploads');

-- 3. Allow admins to upload files
CREATE POLICY "Admins can upload files" 
ON storage.objects FOR INSERT 
WITH CHECK (
  bucket_id = 'uploads' AND 
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- 4. Allow admins to update files
CREATE POLICY "Admins can update files" 
ON storage.objects FOR UPDATE 
USING (
  bucket_id = 'uploads' AND 
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- 5. Allow admins to delete files
CREATE POLICY "Admins can delete files" 
ON storage.objects FOR DELETE 
USING (
  bucket_id = 'uploads' AND 
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);
