import type { APIRoute } from 'astro';
import { dispatchMetaCapiEvent } from '../../lib/metaCapi';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const { eventName, eventId, value, currency, contentIds, email, phone, eventSourceUrl } = body || {};

    if (!eventName || !['AddToCart', 'InitiateCheckout', 'Purchase', 'ViewContent'].includes(eventName)) {
      return new Response(JSON.stringify({ success: false, error: 'Unsupported eventName' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
    const userAgent = request.headers.get('user-agent') || null;
    const fbc = cookies.get('_fbc')?.value || null;
    const fbp = cookies.get('_fbp')?.value || null;

    const result = await dispatchMetaCapiEvent({
      eventName,
      eventId: String(eventId || crypto.randomUUID()),
      value: Number(value) || 0,
      currency: currency || 'BDT',
      contentIds: Array.isArray(contentIds) ? contentIds.map(String) : [],
      email: email || null,
      phone: phone || null,
      eventSourceUrl: eventSourceUrl || request.headers.get('referer') || undefined,
      clientIp,
      userAgent,
      fbc,
      fbp,
    });

    return new Response(JSON.stringify({ success: true, ...result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('[track-conversion] Error:', err);
    return new Response(JSON.stringify({ success: false, error: 'Invalid conversion payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
