import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || Deno.env.get("PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

serve(async (req) => {
  try {
    // 1. Find all abandoned carts that:
    // - haven't been recovered
    // - haven't been emailed yet
    // - were last updated MORE than 2 hours ago
    const twoHoursAgo = new Date();
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2);

    const { data: carts, error } = await supabase
      .from('abandoned_carts')
      .select('*')
      .eq('recovered', false)
      .eq('email_sent', false)
      .lt('last_updated', twoHoursAgo.toISOString());

    if (error) throw error;
    
    if (!carts || carts.length === 0) {
      return new Response(JSON.stringify({ message: "No abandoned carts to process." }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (!RESEND_API_KEY) {
      console.warn("No RESEND_API_KEY configured.");
      return new Response("No RESEND_API_KEY", { status: 500 });
    }

    let sentCount = 0;

    for (const cart of carts) {
      const items = cart.cart_data;
      const firstItem = items[0]?.title || 'your items';

      const html = `
        <div style="font-family: sans-serif; padding: 20px; text-align: center;">
          <h2 style="color: #1a3627;">You left something behind!</h2>
          <p>Hi there,</p>
          <p>We noticed you were looking at <strong>${firstItem}</strong> but didn't complete your order.</p>
          <p>As a luxury brand, we rarely do this, but here is a special 5% off code just for you to complete your purchase today:</p>
          <div style="margin: 20px 0;">
            <span style="background: #1a3627; color: #d4af37; padding: 10px 20px; font-weight: bold; font-family: monospace; font-size: 18px; letter-spacing: 2px;">COMEBACK5</span>
          </div>
          <a href="https://yourwebsite.com/cart" style="display:inline-block; padding:12px 24px; background:#1a3627; color:#fff; text-decoration:none; font-weight: bold; text-transform: uppercase;">Return to Cart</a>
        </div>
      `;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "NAZRAT <onboarding@resend.dev>", 
          to: [cart.email],
          subject: "Did you forget something? Here's 5% off.",
          html: html,
        }),
      });

      if (res.ok) {
        // Mark as emailed
        await supabase
          .from('abandoned_carts')
          .update({ email_sent: true })
          .eq('id', cart.id);
        
        sentCount++;
      } else {
        console.error(`Failed to send email to cart ID: ${cart.id}`, await res.text());
      }
    }

    return new Response(JSON.stringify({ success: true, sent: sentCount }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error processing abandoned carts:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      headers: { "Content-Type": "application/json" },
      status: 400,
    });
  }
});
