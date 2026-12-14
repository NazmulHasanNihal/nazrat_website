import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { dispatchOrderReceiptEmail } from "../_shared/receiptEmail.ts";
import { sendMetaPurchaseEvent } from "../_shared/metaCapi.ts";

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const allowedOrigins = [
    Deno.env.get("SITE_ORIGIN"),
    "http://localhost:4321",
    "https://nazrat.com",
    "https://nazrat.vercel.app",
  ].filter(Boolean);
  const allowedOrigin = allowedOrigins.includes(origin)
    ? origin
    : (Deno.env.get("SITE_ORIGIN") || "https://nazrat.com");
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: getCorsHeaders(req) });
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: getCorsHeaders(req) });
  }

  try {
    const { orderId, paymentID } = await req.json();
    if (!orderId || !paymentID) throw new Error("Missing order or payment reference.");

    // 1. Idempotency pre-check: safe against repeated refreshes on /checkout/bkash/return
    const { data: existingOrder, error: fetchErr } = await supabase
      .from("orders")
      .select("id, payment_status, bkash_payment_id, email, phone, full_name, subtotal, shipping_fee, discount_amount, vat_amount, total_amount")
      .eq("id", orderId)
      .single();

    if (fetchErr || !existingOrder) {
      return new Response(JSON.stringify({ success: false, error: "Order not found." }), {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 404,
      });
    }

    if (existingOrder.payment_status === "Completed") {
      return new Response(
        JSON.stringify({ success: true, alreadyCompleted: true, orderId }),
        {
          headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
          status: 200,
        },
      );
    }

    if (existingOrder.bkash_payment_id && existingOrder.bkash_payment_id !== paymentID) {
      return new Response(JSON.stringify({ success: false, error: "Payment ID mismatch." }), {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 400,
      });
    }

    // 2. Execute payment with bKash gateway
    const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
    const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
    const token = await getBkashToken();

    const res = await fetch(`${base}/checkout/payment/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
        "X-APP-Key": appKey,
        Accept: "application/json",
      },
      body: JSON.stringify({ paymentID }),
    });
    const data = await res.json();

    if (data.statusCode !== "0000" && data.transactionStatus !== "Completed") {
      await supabase.rpc("cancel_failed_bkash_order", {
        p_order_id: orderId,
        p_reason: data.statusMessage || "bKash payment failed",
      });
      return new Response(JSON.stringify({ success: false, error: "bKash payment failed." }), {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 400,
      });
    }

    // 3. Atomically finalize order & award loyalty points once
    const { data: completeResult, error: completeErr } = await supabase.rpc(
      "complete_bkash_payment",
      { p_order_id: orderId, p_bkash_payment_id: paymentID },
    );

    if (completeErr || !completeResult?.success) {
      throw new Error(completeErr?.message || "Failed to finalize order payment.");
    }

    // 4. Server-side receipt & Meta CAPI Purchase dispatch (only on first completion)
    if (!completeResult.already_completed) {
      const { data: orderItems } = await supabase
        .from("order_items")
        .select("product_id, title, variant, quantity, price")
        .eq("order_id", orderId);

      await Promise.all([
        existingOrder.email
          ? dispatchOrderReceiptEmail({
              orderId,
              email: existingOrder.email,
              fullName: existingOrder.full_name,
              subtotal: Number(existingOrder.subtotal) || 0,
              shippingFee: Number(existingOrder.shipping_fee) || 0,
              discountAmount: Number(existingOrder.discount_amount) || 0,
              vatAmount: Number(existingOrder.vat_amount) || 0,
              totalAmount: Number(existingOrder.total_amount) || 0,
              paymentMethod: "bkash",
              items: orderItems || [],
            })
          : Promise.resolve(),
        sendMetaPurchaseEvent({
          orderId,
          totalAmount: Number(existingOrder.total_amount) || 0,
          currency: "BDT",
          email: existingOrder.email,
          phone: existingOrder.phone,
          contentIds: (orderItems || []).map((i: any) => String(i.product_id)),
        }),
      ]);
    }

    return new Response(
      JSON.stringify({
        success: true,
        alreadyCompleted: Boolean(completeResult.already_completed),
        orderId,
      }),
      {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] bKash execute error:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      status: 400,
    });
  }
});
