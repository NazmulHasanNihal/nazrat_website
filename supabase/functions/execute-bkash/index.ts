import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const allowedOrigins = [Deno.env.get('SITE_ORIGIN'), 'http://localhost:4321', 'https://nazrat.vercel.app'];
  const allowedOrigin = allowedOrigins.includes(origin) ? origin : (Deno.env.get('SITE_ORIGIN') || 'https://nazrat.vercel.app');
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

async function getBkashToken(): Promise<string> {
  const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
  const username = Deno.env.get("BKASH_USERNAME") ?? "";
  const password = Deno.env.get("BKASH_PASSWORD") ?? "";
  const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
  const appSecret = Deno.env.get("BKASH_APP_SECRET") ?? "";

  if (!username || !password || !appKey || !appSecret) {
    throw new Error("bKash is not configured.");
  }

  const res = await fetch(`${base}/checkout/token/grant`, {
    method: "POST",
    headers: { "Content-Type": "application/json", username, password, Accept: "application/json" },
    body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
  });
  const data = await res.json();
  if (!data.id_token) throw new Error("Failed to authenticate with bKash.");
  return data.id_token as string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: getCorsHeaders(req) });

  try {
    const { orderId, paymentID } = await req.json();
    if (!orderId || !paymentID) throw new Error("Missing order or payment reference.");

    const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
    const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
    const token = await getBkashToken();

    const res = await fetch(`${base}/checkout/payment/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token, "X-APP-Key": appKey, Accept: "application/json" },
      body: JSON.stringify({ paymentID }),
    });
    const data = await res.json();

    if (data.statusCode !== "0000" && data.transactionStatus !== "Completed") {
      // Mark the order as failed so it can be retried.
      await supabase.from('orders').update({ payment_status: 'Failed', status: 'Cancelled' }).eq('id', orderId);
      return new Response(JSON.stringify({ success: false, error: "bKash payment failed." }), {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" }, status: 400,
      });
    }

    // Payment succeeded — confirm the order and award loyalty points.
    const { data: order } = await supabase.from('orders').select('user_id, total_amount').eq('id', orderId).single();
    const pointsEarned = order ? Math.floor((order.total_amount || 0) / 100) : 0;

    if (order?.user_id && pointsEarned > 0) {
      const { data: profile } = await supabase.from('profiles').select('loyalty_points').eq('id', order.user_id).single();
      if (profile) {
        await supabase.from('profiles').update({ loyalty_points: (profile.loyalty_points || 0) + pointsEarned }).eq('id', order.user_id);
      }
    }

    await supabase.from('orders').update({
      payment_status: 'Completed',
      status: 'Pending', // moves into normal fulfilment
      bkash_payment_id: paymentID,
    }).eq('id', orderId);

    return new Response(JSON.stringify({ success: true, orderId }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" }, status: 200,
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] bKash execute error:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" }, status: 400,
    });
  }
});
