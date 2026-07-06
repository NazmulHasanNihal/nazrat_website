import { Resend } from 'resend';

// Only initialize if the API key exists
const resendApiKey = import.meta.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

export const POST = async ({ request }) => {
  if (!resend) {
    return new Response(JSON.stringify({
      success: false,
      message: "RESEND_API_KEY is not configured in .env"
    }), { status: 500 });
  }

  try {
    const data = await request.json();
    const { orderId, email, fullName, subtotal, total, items } = data;

    if (!email) {
      return new Response(JSON.stringify({
        success: false,
        message: "No email provided."
      }), { status: 400 });
    }

    // Build the items list HTML
    const itemsHtml = items.map(item => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">
          <strong>${item.title}</strong><br/>
          <span style="font-size: 12px; color: #666;">Qty: ${item.quantity} ${item.variant ? `| ${item.variant}` : ''}</span>
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">
          ৳ ${item.price * item.quantity}
        </td>
      </tr>
    `).join('');

    // Generate the HTML Email
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <div style="text-align: center; padding: 30px 0; background-color: #0f172a;">
          <h1 style="color: #d4af37; margin: 0; font-family: Georgia, serif; letter-spacing: 4px;">NAZRAT</h1>
        </div>
        
        <div style="padding: 30px;">
          <h2 style="margin-top: 0;">Thank you for your purchase!</h2>
          <p>Hi ${fullName},</p>
          <p>We're getting your order ready to be shipped. We will notify you when it has been sent.</p>
          
          <h3 style="margin-top: 30px; border-bottom: 2px solid #eee; padding-bottom: 10px;">Order Summary (Order #${orderId.slice(0,8).toUpperCase()})</h3>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            ${itemsHtml}
            <tr>
              <td style="padding: 10px; font-weight: bold; text-align: right;">Subtotal:</td>
              <td style="padding: 10px; text-align: right;">৳ ${subtotal}</td>
            </tr>
            <tr>
              <td style="padding: 10px; font-weight: bold; font-size: 18px; text-align: right; color: #0f172a;">Total:</td>
              <td style="padding: 10px; font-weight: bold; font-size: 18px; text-align: right; color: #0f172a;">৳ ${total}</td>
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
      return new Response(JSON.stringify({ success: false, error }), { status: 400 });
    }

    return new Response(JSON.stringify({ success: true, data: resendData }), { status: 200 });

  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500 });
  }
};
