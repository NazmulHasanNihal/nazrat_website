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

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});

// --- bKash Payment Gateway Helper ---
// Reads credentials from Supabase Function environment variables.
// In Supabase dashboard set:
//   BKASH_BASE_URL  (https://checkout.sandbox.bka.sh/v1.2.0-beta for sandbox, the production URL for live)
//   BKASH_USERNAME
//   BKASH_PASSWORD
//   BKASH_APP_KEY
//   BKASH_APP_SECRET
async function getBkashToken(): Promise<string> {
  const base = Deno.env.get("BKASH_BASE_URL") ?? "https://checkout.sandbox.bka.sh/v1.2.0-beta";
  const username = Deno.env.get("BKASH_USERNAME") ?? "";
  const password = Deno.env.get("BKASH_PASSWORD") ?? "";
  const appKey = Deno.env.get("BKASH_APP_KEY") ?? "";
  const appSecret = Deno.env.get("BKASH_APP_SECRET") ?? "";

  if (!username || !password || !appKey || !appSecret) {
    throw new Error("bKash is not configured. Add Bkash credentials to the Edge Function environment.");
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

  const origin = Deno.env.get("SITE_ORIGIN") ?? (Deno.env.get("SUPABASE_URL") ? "https://nazrat.example.com" : "http://localhost:4321");
  const callbackURL = `${origin}/checkout/bkash/return?order=${orderId}`;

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

  // Persist the bKash payment ID on the order for the execute step.
  await supabase
    .from('orders')
    .update({ bkash_payment_id: data.paymentID, payment_status: 'Initiated' })
    .eq('id', orderId);

  return data.bkashURL as string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  try {
    const { 
      cartItems, 
      formData, 
      couponCode, 
      userId, 
      currency 
    } = await req.json();

    if (!cartItems || cartItems.length === 0) {
      throw new Error("Cart is empty");
    }

    // Resolve the selected payment method (default COD).
    const paymentMethod = (formData.paymentMethod === 'bkash') ? 'bkash' : 'cod';

    // 1. Calculate the subtotal by fetching actual prices from the database
    let subtotal = 0;
    const finalOrderItems = [];

    for (const item of cartItems) {
      const { data: product, error } = await supabase
        .from('products')
        .select('price')
        .eq('id', item.productId)
        .single();
      
      if (error || !product) {
        throw new Error(`Product not found: ${item.title}`);
      }
      
      const price = typeof product.price === 'string' ? parseFloat(product.price.replace(/[^0-9.-]+/g,"")) : product.price;
      subtotal += price * item.quantity;
      
      finalOrderItems.push({
        product_id: item.productId,
        title: item.title,
        price: price,
        quantity: item.quantity,
        image_url: item.imageUrl,
        variant: item.variant || null
      });
    }

    // 2. Validate Coupon Code securely
    let discount = 0;
    let appliedCoupon = null;

    if (couponCode) {
      const { data: coupon, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', couponCode.toUpperCase())
        .eq('is_active', true)
        .single();

      if (coupon) {
        const currentDate = new Date().toISOString();
        const isValidDate = (!coupon.valid_from || coupon.valid_from <= currentDate) && 
                            (!coupon.valid_until || coupon.valid_until >= currentDate);
        const isValidUsage = !coupon.usage_limit || (coupon.used_count || 0) < coupon.usage_limit;
        const isValidMinAmount = !coupon.minimum_order_amount || subtotal >= coupon.minimum_order_amount;

        if (isValidDate && isValidUsage && isValidMinAmount) {
          appliedCoupon = coupon;
          if (coupon.discount_type === 'percentage') {
            discount = subtotal * (coupon.discount_value / 100);
          } else if (coupon.discount_type === 'fixed') {
            discount = coupon.discount_value;
          }
        }
      }
    }

    // 3. Calculate shipping based on location
    const shippingFee = formData.city === 'Dhaka' ? 80 : 150;
    
    // 4. Calculate Final Total
    const totalAmount = Math.max(0, subtotal - discount) + shippingFee;

    // 5. Create Order
    const isBkash = paymentMethod === 'bkash';
    const orderPayload = {
      user_id: userId || null,
      full_name: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      address: formData.address,
      city: formData.city,
      country: formData.country,
      postal_code: formData.postalCode,
      total_amount: totalAmount,
      currency: currency || 'BDT',
      // COD: order is placed immediately as 'Pending'.
      // bKash: order waits for the gateway callback before it's 'Confirmed'.
      status: isBkash ? 'Awaiting Payment' : 'Pending',
      payment_method: paymentMethod,
      payment_status: isBkash ? 'Pending' : 'Pending',
      shipping_fee: shippingFee,
      discount_amount: discount,
      coupon_code: appliedCoupon ? appliedCoupon.code : null,
      order_notes: formData.orderNotes || null
    };

    const { data: newOrder, error: orderError } = await supabase
      .from('orders')
      .insert([orderPayload])
      .select('id')
      .single();

    if (orderError) throw orderError;

    // 6. Insert Order Items
    const orderItemsPayload = finalOrderItems.map(item => ({
      ...item,
      order_id: newOrder.id
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItemsPayload);

    if (itemsError) throw itemsError;

    // 7. Update Coupon Usage
    if (appliedCoupon) {
      await supabase
        .from('coupons')
        .update({ used_count: (appliedCoupon.used_count || 0) + 1 })
        .eq('id', appliedCoupon.id);
    }

    // 8. Award Loyalty Points (only meaningful once paid, but kept for COD parity)
    if (userId && !isBkash) {
      const pointsEarned = Math.floor(totalAmount / 100);
      if (pointsEarned > 0) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('loyalty_points')
          .eq('id', userId)
          .single();

        if (profile) {
          await supabase
            .from('profiles')
            .update({ loyalty_points: (profile.loyalty_points || 0) + pointsEarned })
            .eq('id', userId);
        }
      }
    }

    // 9. bKash: create a payment and return the redirect URL
    if (isBkash) {
      const bkashUrl = await createBkashPayment(newOrder.id, totalAmount, currency || 'BDT');
      return new Response(JSON.stringify({ success: true, orderId: newOrder.id, bkashURL: bkashUrl }), {
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Return the created order id (COD)
    return new Response(JSON.stringify({ success: true, orderId: newOrder.id }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      status: 200,
    });

  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error creating order:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      status: 400,
    });
  }
});
