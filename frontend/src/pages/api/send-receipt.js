import { Resend } from 'resend';

// Only initialize if the API key exists
const resendApiKey = import.meta.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

function escapeHtml(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const POST = async ({ request }) => {
  if (!resend) {
    return new Response(JSON.stringify({
      success: false,
      message: "RESEND_API_KEY is not configured in .env"
    }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }

  try {
    const data = await request.json();
    const { orderId, email, fullName, subtotal, total, items } = data;

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return new Response(JSON.stringify({
        success: false,
        message: "Valid email address required."
      }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    if (!orderId || !Array.isArray(items)) {
      return new Response(JSON.stringify({
        success: false,
        message: "Missing orderId or items array."
      }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    const safeFullName = escapeHtml(fullName || 'Valued Customer');
    const safeOrderId = escapeHtml(orderId).slice(0, 8).toUpperCase();
    const safeSubtotal = Number(String(subtotal).replace(/[^\d.]/g, '')).toLocaleString();
    const safeTotal = Number(String(total).replace(/[^\d.]/g, '')).toLocaleString();

    // Build the items list HTML with strict escaping
    const itemsHtml = items.map(item => {
      const title = escapeHtml(item.title || 'Custom Item');
      const variant = item.variant ? ` | ${escapeHtml(item.variant)}` : '';
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
      const price = Math.max(0, parseInt(item.price, 10) || 0);
      const rowTotal = (price * qty).toLocaleString();

      return `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #eee;">
            <strong>${title}</strong><br/>
            <span style="font-size: 12px; color: #666;">Qty: ${qty}${variant}</span>
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">
            ৳ ${rowTotal}
          </td>
        </tr>
      `;
    }).join('');

    // Generate the HTML Email
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <div style="text-align: center; padding: 30px 0; background-color: #0f172a;">
          <h1 style="color: #d4af37; margin: 0; font-family: Georgia, serif; letter-spacing: 4px;">NAZRAT</h1>
        </div>
        
        <div style="padding: 30px;">
          <h2 style="margin-top: 0;">Thank you for your purchase!</h2>
          <p>Hi ${safeFullName},</p>
          <p>We're getting your order ready to be shipped. We will notify you when it has been sent.</p>
          
          <h3 style="margin-top: 30px; border-bottom: 2px solid #eee; padding-bottom: 10px;">Order Summary (Order #${safeOrderId})</h3>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            ${itemsHtml}
            <tr>
              <td style="padding: 10px; font-weight: bold; text-align: right;">Subtotal:</td>
              <td style="padding: 10px; text-align: right;">৳ ${safeSubtotal}</td>
            </tr>
            <tr>
              <td style="padding: 10px; font-weight: bold; font-size: 18px; text-align: right; color: #0f172a;">Total:</td>
              <td style="padding: 10px; font-weight: bold; font-size: 18px; text-align: right; color: #0f172a;">৳ ${safeTotal}</td>
            </tr>
          </table>
          
          <p style="font-size: 12px; color: #666; margin-top: 40px; text-align: center;">
            If you have any questions, reply to this email or contact us at contact@nazrat.com
          </p>
        </div>
      </div>
    `;

    // Send the email
    const { data: resendData, error } = await resend.emails.send({
      from: 'NAZRAT <onboarding@resend.dev>', // Note: In production, you must use a verified domain
      to: [email],
      subject: `Order Confirmation #${orderId.slice(0,8).toUpperCase()}`,
      html: emailHtml,
    });

    if (error) {
      const correlationId = crypto.randomUUID();
      console.error(`[${correlationId}] Error sending receipt email:`, error);
      return new Response(JSON.stringify({ success: false, error: "Failed to send email.", correlationId }), { status: 400 });
    }

    return new Response(JSON.stringify({ success: true, data: resendData }), { status: 200 });

  } catch (error) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Exception in send-receipt:`, error);
    return new Response(JSON.stringify({ success: false, error: "An internal server error occurred.", correlationId }), { status: 500 });
  }
};
