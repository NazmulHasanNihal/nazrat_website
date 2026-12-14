function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface ReceiptItem {
  title?: string;
  variant?: string | null;
  quantity?: number;
  price?: number;
}

export interface ReceiptPayload {
  orderId: string;
  email?: string | null;
  fullName?: string | null;
  subtotal: number;
  shippingFee?: number;
  discountAmount?: number;
  vatAmount?: number;
  totalAmount: number;
  paymentMethod?: string;
  items: ReceiptItem[];
}

export async function dispatchOrderReceiptEmail(payload: ReceiptPayload): Promise<{ sent: boolean; reason?: string }> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "NAZRAT <onboarding@resend.dev>";

  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return { sent: false, reason: "no_valid_email" };
  }
  if (!resendApiKey) {
    console.warn("[receiptEmail] RESEND_API_KEY not configured; skipping order receipt email.");
    return { sent: false, reason: "missing_resend_api_key" };
  }

  const safeFullName = escapeHtml(payload.fullName || "Valued Customer");
  const safeOrderId = escapeHtml(payload.orderId).slice(0, 8).toUpperCase();
  const safePaymentMethod = escapeHtml((payload.paymentMethod || "cod").toUpperCase());

  const itemsHtml = (payload.items || []).map((item) => {
    const title = escapeHtml(item.title || "Item");
    const variant = item.variant ? ` | ${escapeHtml(item.variant)}` : "";
    const qty = Math.max(1, Number(item.quantity) || 1);
    const price = Math.max(0, Number(item.price) || 0);
    return `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">
          <strong>${title}</strong><br/>
          <span style="font-size: 12px; color: #666;">Qty: ${qty}${variant}</span>
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">
          &#2547; ${(price * qty).toLocaleString()}
        </td>
      </tr>
    `;
  }).join("");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #121614;">
      <div style="text-align: center; padding: 28px 0; background-color: #2A5C38;">
        <h1 style="color: #C29B4A; margin: 0; font-family: Georgia, serif; letter-spacing: 5px;">NAZRAT</h1>
      </div>
      <div style="padding: 30px; background: #FAF8F5;">
        <h2 style="margin-top: 0; color: #2A5C38;">Thank you for your order</h2>
        <p>Hi ${safeFullName},</p>
        <p>Your order <strong>#${safeOrderId}</strong> (${safePaymentMethod}) has been confirmed and is being prepared at our atelier.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 24px 0; background: #fff;">
          ${itemsHtml}
          <tr>
            <td style="padding: 10px; text-align: right; color: #555;">Subtotal:</td>
            <td style="padding: 10px; text-align: right;">&#2547; ${Number(payload.subtotal || 0).toLocaleString()}</td>
          </tr>
          ${Number(payload.discountAmount || 0) > 0 ? `
          <tr>
            <td style="padding: 10px; text-align: right; color: #2A5C38;">Discount:</td>
            <td style="padding: 10px; text-align: right; color: #2A5C38;">- &#2547; ${Number(payload.discountAmount).toLocaleString()}</td>
          </tr>` : ""}
          ${Number(payload.shippingFee || 0) > 0 ? `
          <tr>
            <td style="padding: 10px; text-align: right; color: #555;">Shipping:</td>
            <td style="padding: 10px; text-align: right;">&#2547; ${Number(payload.shippingFee).toLocaleString()}</td>
          </tr>` : ""}
          ${Number(payload.vatAmount || 0) > 0 ? `
          <tr>
            <td style="padding: 10px; text-align: right; color: #555;">VAT (5%):</td>
            <td style="padding: 10px; text-align: right;">&#2547; ${Number(payload.vatAmount).toLocaleString()}</td>
          </tr>` : ""}
          <tr>
            <td style="padding: 12px 10px; font-weight: bold; font-size: 16px; text-align: right; color: #2A5C38;">Total:</td>
            <td style="padding: 12px 10px; font-weight: bold; font-size: 16px; text-align: right; color: #2A5C38;">&#2547; ${Number(payload.totalAmount || 0).toLocaleString()}</td>
          </tr>
        </table>
        <p style="font-size: 12px; color: #666; text-align: center;">Questions? Contact nazratshop@gmail.com</p>
      </div>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [payload.email],
        subject: `NAZRAT Order Confirmation #${safeOrderId}`,
        html,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error("[receiptEmail] Resend failed:", errText);
      return { sent: false, reason: "resend_api_error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("[receiptEmail] Exception:", err);
    return { sent: false, reason: "network_error" };
  }
}
