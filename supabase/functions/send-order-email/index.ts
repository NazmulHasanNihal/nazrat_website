import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

serve(async (req) => {
  try {
    const payload = await req.json();
    console.log("Webhook received payload:", payload);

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
          subject = `Your Order has been Delivered! 🎁`;
          html = `<h2>Enjoy your luxury pieces, ${newRecord.full_name}!</h2><p>Your order has been delivered.</p>`;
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
              from: "NAZRAT <updates@your-domain.com>", // Update this when configuring Resend
              to: [newRecord.email],
              subject: subject,
              html: html,
            }),
          });

          const data = await res.json();
          console.log("Resend API response:", data);
        } else {
          console.warn("RESEND_API_KEY not configured. Email not sent.");
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    console.error("Error processing webhook:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { "Content-Type": "application/json" },
      status: 400,
    });
  }
});
