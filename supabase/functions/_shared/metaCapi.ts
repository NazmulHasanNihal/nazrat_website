async function sha256Hex(value: string): Promise<string> {
  const normalized = value.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("01") && digits.length === 11) {
    return `88${digits}`;
  }
  return digits;
}

export interface MetaPurchaseInput {
  orderId: string;
  totalAmount: number;
  currency?: string;
  email?: string | null;
  phone?: string | null;
  contentIds?: string[];
  eventSourceUrl?: string;
  fbc?: string | null;
  fbp?: string | null;
}

export async function sendMetaPurchaseEvent(input: MetaPurchaseInput): Promise<{ sent: boolean; reason?: string }> {
  const pixelId = Deno.env.get("META_PIXEL_ID");
  const accessToken = Deno.env.get("META_CAPI_ACCESS_TOKEN");

  if (!pixelId || !accessToken) {
    console.warn("[metaCapi] META_PIXEL_ID or META_CAPI_ACCESS_TOKEN not configured; skipping Purchase CAPI.");
    return { sent: false, reason: "missing_meta_credentials" };
  }

  try {
    const userData: Record<string, unknown> = {};
    if (input.email) {
      userData.em = [await sha256Hex(input.email)];
    }
    const phoneDigits = normalizePhoneDigits(input.phone);
    if (phoneDigits) {
      userData.ph = [await sha256Hex(phoneDigits)];
    }
    if (input.fbc) userData.fbc = input.fbc;
    if (input.fbp) userData.fbp = input.fbp;

    const payload = {
      data: [
        {
          event_name: "Purchase",
          event_time: Math.floor(Date.now() / 1000),
          event_id: input.orderId,
          action_source: "website",
          event_source_url: input.eventSourceUrl || Deno.env.get("SITE_ORIGIN") || "https://nazrat.com",
          user_data: userData,
          custom_data: {
            currency: input.currency || "BDT",
            value: Number(input.totalAmount) || 0,
            content_ids: input.contentIds || [],
            content_type: "product",
          },
        },
      ],
    };

    const res = await fetch(`https://graph.facebook.com/v20.0/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      console.error("[metaCapi] Meta Graph API error:", await res.text());
      return { sent: false, reason: "meta_api_error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("[metaCapi] Exception:", err);
    return { sent: false, reason: "network_error" };
  }
}
