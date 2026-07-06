import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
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
      status: 'Pending',
      payment_method: formData.paymentMethod,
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

    // 8. Award Loyalty Points
    if (userId) {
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

    // Return the created order id
    return new Response(JSON.stringify({ success: true, orderId: newOrder.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (err) {
    console.error("Error creating order:", err);
    return new Response(JSON.stringify({ error: err.message || "Failed to create order" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
