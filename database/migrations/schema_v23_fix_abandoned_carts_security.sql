-- Fix Security for Abandoned Carts
-- Prevent users from overwriting the 'email_sent' and 'recovered' columns via UPSERT

-- We can do this with a trigger that forces these columns to remain unchanged
-- unless the update is done by the Service Role (admin).

CREATE OR REPLACE FUNCTION public.protect_abandoned_cart_flags()
RETURNS TRIGGER AS $$
BEGIN
  -- If the role is anon or authenticated (i.e. from the frontend), prevent changing these flags
  IF (auth.role() = 'anon' OR auth.role() = 'authenticated') THEN
    NEW.email_sent = OLD.email_sent;
    NEW.recovered = OLD.recovered;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS enforce_cart_security ON public.abandoned_carts;
CREATE TRIGGER enforce_cart_security
  BEFORE UPDATE ON public.abandoned_carts
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_abandoned_cart_flags();
