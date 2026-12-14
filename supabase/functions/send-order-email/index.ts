import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

serve(async (req) => {
  try {
    const payload = await req.json();

    // We only care about UPDATE events to the orders table
    if (payload.type === "UPDATE" && payload.table === "orders") {
      const oldRecord = payload.old_record;
      const newRecord = payload.record;

      // Check if status changed
      if (oldRecord.status !== newRecord.status && newRecord.email) {
        
        let subject = `Order Status Update: ${newRecord.id}`;
        let html = `<h1>Your Order is now: ${newRecord.status}</h1>`;
        
        if (newRecord.status === 'Shipped') {
          subject = `Your Order has Shipped! 🚚`;
          html = `
            <h2>Great news, ${newRecord.full_name}!</h2>
            <p>Your order is on its way.</p>
            ${newRecord.tracking_number ? `
              <p><strong>Courier:</strong> ${newRecord.courier_name || 'Standard'}</p>
              <p><strong>Tracking Number:</strong> ${newRecord.tracking_number}</p>
              ${newRecord.tracking_url ? `<p><a href="${newRecord.tracking_url}">Track your package here</a></p>` : ''}
            ` : ''}
          `;
        } else if (newRecord.status === 'Delivered') {
          subject = `How was your NAZRAT experience? 🎁`;
          html = `
            <div style="font-family: sans-serif; padding: 20px;">
              <h2>Hi ${newRecord.full_name},</h2>
              <p>Your order #${newRecord.id.split('-')[0]} was recently delivered!</p>
              <p>We hope you love your new pieces. If you could take a moment to leave a review on our website, we would greatly appreciate it.</p>
              <p><strong>Leave a photo review and get 10% off your next purchase!</strong></p>
              <a href="https://yourwebsite.com/products" style="display:inline-block; padding:10px 20px; background:#000; color:#fff; text-decoration:none; margin-top: 10px;">Review Now</a>
            </div>
          `;
        }

        // Send email via Resend
        if (RESEND_API_KEY) {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: "NAZRAT <onboarding@resend.dev>", 
              to: [newRecord.email],
              subject: subject,
              html: html,
            }),
          });

          const data = await res.json();
          // console.log("Resend API response:", data);
        } else {
          console.warn("RESEND_API_KEY not configured. Email not sent.");
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error processing webhook:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      headers: { "Content-Type": "application/json" },
      status: 400,
    });
  }
});
