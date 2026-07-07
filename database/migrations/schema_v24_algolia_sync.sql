-- Algolia Sync Webhook
-- This trigger fires whenever a product is added, updated, or deleted
-- and calls the Edge Function to sync the changes to Algolia automatically.

CREATE OR REPLACE FUNCTION public.sync_product_to_algolia()
RETURNS TRIGGER AS $$
DECLARE
  url TEXT;
  headers JSONB;
  payload JSONB;
  -- We need the Anon key to hit our own Edge Function, assuming it verifies JWT or we just pass it to invoke.
  -- Wait, Edge Functions without JWT verification can be invoked anonymously if we use Anon key.
  -- We will inject the anon key here or just pass the authorization header.
BEGIN
  -- Your Supabase Edge Function URL for Algolia Sync
  url := 'https://hnehrjejdpnmbhsjkhot.supabase.co/functions/v1/sync-algolia';
  
  -- The secret anon key needs to be passed. We can use current_setting('request.jwt.claims', true) 
  -- but it's easier to just pass a basic payload since the Edge function uses the Anon key from the environment.
  -- Actually, the Edge Function requires Authorization: Bearer <ANON_KEY> to execute if we don't disable JWT verification.
  -- Since we don't have the Anon key hardcoded here, we can disable JWT verification on the function itself,
  -- OR pass the anon key. Let's assume the user will deploy the function with --no-verify-jwt.
  
  headers := jsonb_build_object(
    'Content-Type', 'application/json'
  );

  payload := jsonb_build_object(
    'type', TG_OP,
    'record', row_to_json(NEW),
    'old_record', row_to_json(OLD)
  );

  -- Perform the background HTTP request
  PERFORM net.http_post(
    url := url,
    headers := headers,
    body := payload
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on INSERT, UPDATE, or DELETE
DROP TRIGGER IF EXISTS on_product_change_sync_algolia ON public.products;
CREATE TRIGGER on_product_change_sync_algolia
  AFTER INSERT OR UPDATE OR DELETE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_product_to_algolia();
