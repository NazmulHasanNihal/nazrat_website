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

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});

async function getBkashToken(): Promise<string> {
  const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
  const username = Deno.env.get("BKASH_USERNAME") ?? "";
  const password = Deno.env.get("BKASH_PASSWORD") ?? "";
  const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
  const appSecret = Deno.env.get("BKASH_APP_SECRET") ?? "";

  if (!username || !password || !appKey || !appSecret) {
    throw new Error("bKash is not configured. Add bKash credentials to Edge Function environment.");
  }

  const res = await fetch(`${base}/checkout/token/grant`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      username,
      password,
      Accept: "application/json",
    },
    body: JSON.stringify({
      app_key: appKey,
      app_secret: appSecret,
    }),
  });

  const data = await res.json();
  if (!data.id_token) {
    throw new Error("Failed to authenticate with bKash.");
  }
  return data.id_token as string;
}

async function createBkashPayment(orderId: string, amount: number, currency: string): Promise<string> {
  const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
  const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
  const token = await getBkashToken();

  const origin = Deno.env.get("SITE_ORIGIN") ?? "https://nazrat.com";
  const callbackURL = `${origin.replace(/\/$/, "")}/checkout/bkash/return?order=${orderId}`;

  const res = await fetch(`${base}/checkout/payment/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      "X-APP-Key": appKey,
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: amount.toFixed(2),
      currency: currency === "USD" ? "USD" : "BDT",
      intent: "sale",
      merchantInvoiceNumber: orderId,
      callbackURL,
    }),
  });

  const data = await res.json();
  if (!data.paymentID || !data.bkashURL) {
    throw new Error(data.statusMessage || "Failed to initiate bKash payment.");
  }

  await supabase
    .from("orders")
    .update({ bkash_payment_id: data.paymentID, payment_status: "Initiated" })
    .eq("id", orderId);

  return data.bkashURL as string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    });
  }

  try {
    const {
      cartItems,
      formData,
      couponCode,
      userId,
      currency,
    } = await req.json();

    if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
      throw new Error("Cart is empty.");
    }
    if (!formData) {
      throw new Error("Shipping form data is required.");
    }

    const paymentMethod = formData.paymentMethod === "bkash" ? "bkash" : "cod";

    // Derive authenticated user from JWT if present (falls back to provided userId only when service/guest)
    let resolvedUserId: string | null = userId || null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      const { data: authData } = await supabase.auth.getUser(token);
      if (authData?.user?.id) {
        resolvedUserId = authData.user.id;
      }
    }

    const atomicPayload = {
      items: cartItems.map((item: any) => ({
        product_id: item.productId || item.id,
        quantity: Math.max(1, Number(item.quantity) || 1),
        variant: item.variant || null,
        image_url: item.imageUrl || item.image_url || null,
        is_bundle_item: Boolean(item.isBundleItem || item.is_bundle_item),
      })),
      full_name: formData.fullName,
      email: formData.email || null,
      phone: formData.phone,
      address: formData.address,
      city: formData.city || "Dhaka",
      division: formData.division || null,
      district: formData.district || null,
      area: formData.area || null,
      delivery_zone: formData.deliveryZone || formData.delivery_zone || null,
      country: formData.country || "Bangladesh",
      postal_code: formData.postalCode || null,
      order_notes: formData.orderNotes || formData.notes || null,
      payment_method: paymentMethod,
      coupon_code: couponCode || null,
      user_id: resolvedUserId,
      currency: currency || "BDT",
      order_source: "web",
      include_vat: true,
    };

    // Execute atomic inventory check, row locking, pricing, coupon & order insert
    const { data: orderResult, error: rpcError } = await supabase.rpc(
      "create_order_atomic",
      { p_payload: atomicPayload },
    );

    if (rpcError || !orderResult?.order_id) {
      throw new Error(rpcError?.message || "Could not create order atomically.");
    }

    const orderId = orderResult.order_id as string;
    const totalAmount = Number(orderResult.total_amount) || 0;

    // Server-side order_placed growth event w/ DB-hashed phone (non-blocking)
    try {
      const { data: phoneHash } = await supabase.rpc("normalize_and_hash_phone", {
        p_phone: formData.phone || "",
      });
      const eventRows = (orderResult.items || []).map((item: any) => ({
        event_id: `srv_placed_${orderId}_${item.product_id}`,
        event_name: "order_placed",
        anonymous_id: resolvedUserId ? `usr_${resolvedUserId}` : `ord_${orderId}`,
        user_id: resolvedUserId,
        phone_hash: phoneHash || null,
        product_id: String(item.product_id),
        order_id: orderId,
        traffic_source: "web",
        device_type: "server",
        properties: {
          quantity: item.quantity,
          price: item.price,
          payment_method: paymentMethod,
        },
      }));
      if (eventRows.length > 0) {
        await supabase.from("events").upsert(eventRows, { onConflict: "event_id", ignoreDuplicates: true });
      }
    } catch {
      // Non-fatal if schema_v32 is not yet applied
    }

    // Mark abandoned cart recovered on server if email exists
    if (formData.email) {
      await supabase
        .from("abandoned_carts")
        .update({ recovered: true })
        .eq("email", formData.email);
    }

    if (paymentMethod === "bkash") {
      try {
        const bkashUrl = await createBkashPayment(orderId, totalAmount, currency || "BDT");
        return new Response(
          JSON.stringify({
            success: true,
            orderId,
            totalAmount,
            bkashURL: bkashUrl,
          }),
          {
            headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
            status: 200,
          },
        );
      } catch (bkashErr: any) {
        // Restore reserved stock & coupon usage immediately if payment initiation failed
        await supabase.rpc("cancel_failed_bkash_order", {
          p_order_id: orderId,
          p_reason: bkashErr?.message || "Failed to initiate bKash payment",
        });
        throw bkashErr;
      }
    }

    // COD: dispatch confirmation email & Meta CAPI Purchase server-side (graceful if unset)
    await Promise.all([
      dispatchOrderReceiptEmail({
        orderId,
        email: formData.email,
        fullName: formData.fullName,
        subtotal: Number(orderResult.subtotal) || 0,
        shippingFee: Number(orderResult.shipping_fee) || 0,
        discountAmount: Number(orderResult.discount_amount) || 0,
        vatAmount: Number(orderResult.vat_amount) || 0,
        totalAmount,
        paymentMethod: "cod",
        items: orderResult.items || [],
      }),
      sendMetaPurchaseEvent({
        orderId,
        totalAmount,
        currency: "BDT",
        email: formData.email,
        phone: formData.phone,
        contentIds: (orderResult.items || []).map((i: any) => String(i.product_id)),
      }),
    ]);

    return new Response(
      JSON.stringify({
        success: true,
        orderId,
        totalAmount,
      }),
      {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error creating order:`, err);
    return new Response(
      JSON.stringify({
        error: err?.message || "Failed to place order.",
        correlationId,
      }),
      {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 400,
      },
    );
  }
});
