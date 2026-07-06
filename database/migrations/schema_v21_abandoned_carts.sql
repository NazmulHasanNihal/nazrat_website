-- Create abandoned_carts table to track incomplete checkouts
CREATE TABLE IF NOT EXISTS public.abandoned_carts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT NOT NULL,
    cart_data JSONB NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    recovered BOOLEAN NOT NULL DEFAULT false, -- Turns true if they eventually buy
    email_sent BOOLEAN NOT NULL DEFAULT false, -- Turns true when our cron job emails them
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Turn on RLS
ALTER TABLE public.abandoned_carts ENABLE ROW LEVEL SECURITY;

-- Allow anyone (even anonymous guests) to UPSERT their cart
CREATE POLICY "Anyone can upsert abandoned carts"
ON public.abandoned_carts FOR ALL
USING (true)
WITH CHECK (true);

-- Create a unique constraint on email so we can upsert
ALTER TABLE public.abandoned_carts ADD CONSTRAINT unique_email UNIQUE (email);

-- Function to automatically update last_updated
CREATE OR REPLACE FUNCTION public.handle_updated_at_abandoned_cart()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_updated = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_abandoned_cart_updated ON public.abandoned_carts;
CREATE TRIGGER on_abandoned_cart_updated
  BEFORE UPDATE ON public.abandoned_carts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at_abandoned_cart();
