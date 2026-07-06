-- Create the webhook trigger to call the Edge Function on Order updates
-- IMPORTANT: You must replace 'YOUR_PROJECT_URL' and 'YOUR_ANON_KEY' with your actual Supabase project credentials.

-- 1. Create a function to call the webhook
CREATE OR REPLACE FUNCTION public.handle_order_status_update()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if the status actually changed
  IF OLD.status <> NEW.status THEN
    PERFORM
      net.http_post(
        url := 'YOUR_PROJECT_URL/functions/v1/send-order-email',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer YOUR_ANON_KEY'
        ),
        body := jsonb_build_object(
          'type', TG_OP,
          'table', TG_TABLE_NAME,
          'schema', TG_TABLE_SCHEMA,
          'record', row_to_json(NEW),
          'old_record', row_to_json(OLD)
        )
      );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create the trigger on the orders table
DROP TRIGGER IF EXISTS on_order_status_update ON public.orders;
CREATE TRIGGER on_order_status_update
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_order_status_update();
