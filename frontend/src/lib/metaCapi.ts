import { createHash } from 'node:crypto';

function sha256(val: string): string {
  return createHash('sha256').update(val.trim().toLowerCase()).digest('hex');
}

function normalizePhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
}

export interface MetaCapiEvent {
  eventName: 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'ViewContent';
  eventId: string;
  value?: number;
  currency?: string;
  contentIds?: string[];
  email?: string | null;
  phone?: string | null;
  eventSourceUrl?: string;
  clientIp?: string | null;
  userAgent?: string | null;
  fbc?: string | null;
  fbp?: string | null;
}

export async function dispatchMetaCapiEvent(event: MetaCapiEvent): Promise<{ sent: boolean; skipped?: boolean; reason?: string }> {
  const pixelId = import.meta.env.META_PIXEL_ID;
  const accessToken = import.meta.env.META_CAPI_ACCESS_TOKEN;

  if (!pixelId || !accessToken) {
    return { sent: false, skipped: true, reason: 'META_PIXEL_ID or META_CAPI_ACCESS_TOKEN not configured' };
  }

  const userData: Record<string, unknown> = {};
  if (event.email) userData.em = [sha256(event.email)];
  const phoneDigits = normalizePhone(event.phone);
  if (phoneDigits) userData.ph = [sha256(phoneDigits)];
  if (event.clientIp) userData.client_ip_address = event.clientIp;
  if (event.userAgent) userData.client_user_agent = event.userAgent;
  if (event.fbc) userData.fbc = event.fbc;
  if (event.fbp) userData.fbp = event.fbp;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: [
            {
              event_name: event.eventName,
              event_time: Math.floor(Date.now() / 1000),
              event_id: event.eventId,
              action_source: 'website',
              event_source_url: event.eventSourceUrl || 'https://nazrat.com',
              user_data: userData,
              custom_data: {
                currency: event.currency || 'BDT',
                value: Number(event.value) || 0,
                content_ids: event.contentIds || [],
                content_type: 'product',
              },
            },
          ],
        }),
      }
    );

    if (!res.ok) {
      console.error('[metaCapi] Failed:', await res.text());
      return { sent: false, reason: 'meta_graph_error' };
    }
    return { sent: true };
  } catch (err) {
    console.error('[metaCapi] Network error:', err);
    return { sent: false, reason: 'network_error' };
  }
}
