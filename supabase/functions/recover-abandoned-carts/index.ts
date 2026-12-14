import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || Deno.env.get("PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const SITE_ORIGIN = (Deno.env.get("SITE_ORIGIN") || "https://nazrat.com").replace(/\/$/, "");

const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

serve(async (_req) => {
  try {
    // Prevent duplicate abandoned-cart emails when Klaviyo owns abandoned-cart flows
    let engine = (Deno.env.get("ABANDONED_CART_ENGINE") || "").toLowerCase();
    if (!engine) {
      const { data: settings } = await supabase
        .from("store_settings")
        .select("abandoned_cart_engine")
        .eq("id", 1)
        .maybeSingle();
      engine = (settings?.abandoned_cart_engine || "resend").toLowerCase();
    }

    if (engine === "klaviyo") {
      return new Response(
        JSON.stringify({
          success: true,
          skipped: true,
          engine,
          message: "Abandoned cart recovery delegated to Klaviyo; Resend skipped.",
        }),
        { headers: { "Content-Type": "application/json" }, status: 200 },
      );
    }

    // 1. Find abandoned carts not recovered, not emailed, inactive > 2 hours
    const twoHoursAgo = new Date();
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2);

    const { data: carts, error } = await supabase
      .from("abandoned_carts")
      .select("*")
      .eq("recovered", false)
      .eq("email_sent", false)
      .lt("last_updated", twoHoursAgo.toISOString());

    if (error) throw error;

    if (!carts || carts.length === 0) {
      return new Response(JSON.stringify({ message: "No abandoned carts to process." }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (!RESEND_API_KEY) {
      console.warn("[recover-abandoned-carts] No RESEND_API_KEY configured; degrading gracefully.");
      return new Response(JSON.stringify({ success: false, skipped: true, reason: "missing_resend_api_key" }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    let sentCount = 0;

    for (const cart of carts) {
      const items = Array.isArray(cart.cart_data) ? cart.cart_data : [];
      const firstItem = escapeHtml(items[0]?.title || "your selected pieces");

      const html = `
        <div style="font-family: Arial, sans-serif; padding: 28px; text-align: center; background: #FAF8F5; color: #121614;">
          <h2 style="color: #2A5C38; font-family: Georgia, serif;">You left something behind</h2>
          <p>Hi there,</p>
          <p>We noticed you were admiring <strong>${firstItem}</strong> but didn't complete your order.</p>
          <p>Enjoy a private 5% courtesy privilege to complete your selection today:</p>
          <div style="margin: 22px 0;">
            <span style="background: #2A5C38; color: #C29B4A; padding: 10px 22px; font-weight: bold; font-family: monospace; font-size: 18px; letter-spacing: 2px;">COMEBACK5</span>
          </div>
          <a href="${SITE_ORIGIN}/checkout" style="display:inline-block; padding:12px 24px; background:#2A5C38; color:#fff; text-decoration:none; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">Return to Checkout</a>
        </div>
      `;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: Deno.env.get("RESEND_FROM_EMAIL") || "NAZRAT <onboarding@resend.dev>",
          to: [cart.email],
          subject: "Did you forget something? Here is 5% off.",
          html,
        }),
      });

      if (res.ok) {
        await supabase
          .from("abandoned_carts")
          .update({ email_sent: true })
          .eq("id", cart.id);
        sentCount++;
      } else {
        console.error(`Failed to send email to cart ID: ${cart.id}`, await res.text());
      }
    }

    return new Response(JSON.stringify({ success: true, engine, sent: sentCount }), {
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
