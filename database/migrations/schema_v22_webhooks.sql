-- Finalize Webhooks for Marketing Engine
-- IMPORTANT: You must replace 'YOUR_PROJECT_URL' and 'YOUR_ANON_KEY' with your actual Supabase project credentials.

-- 1. Webhook for Post-Purchase Marketing (Order Status Updates)
CREATE OR REPLACE FUNCTION public.handle_order_status_update()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if the status actually changed
  IF OLD.status <> NEW.status THEN
    PERFORM
      net.http_post(
        url := 'https://hnehrjejdpnmbhsjkhot.supabase.co/functions/v1/send-order-email',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuZWhyamVqZHBubWJoc2praG90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjM1NjMsImV4cCI6MjA5NzE5OTU2M30.PsXCSgvHCY-1MBvXwcouCldlPcEf4WjIpVEpE4JMrr8'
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

-- Re-create the trigger
DROP TRIGGER IF EXISTS on_order_status_update ON public.orders;
CREATE TRIGGER on_order_status_update
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_order_status_update();

-- Note: The Abandoned Cart recovery is triggered by pg_cron, which must be enabled in the Supabase Dashboard.
-- You can enable pg_cron via the Database Extensions menu.
-- Then, run something like this in the SQL Editor to schedule it to run every hour:
--
-- SELECT cron.schedule(
--   'invoke-recover-abandoned-carts',
--   '0 * * * *', -- Every hour
--   $$
--   SELECT net.http_post(
--       url:='https://hnehrjejdpnmbhsjkhot.supabase.co/functions/v1/recover-abandoned-carts',
--       headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuZWhyamVqZHBubWJoc2praG90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjM1NjMsImV4cCI6MjA5NzE5OTU2M30.PsXCSgvHCY-1MBvXwcouCldlPcEf4WjIpVEpE4JMrr8"}'::jsonb
--   )
--   $$
-- );
