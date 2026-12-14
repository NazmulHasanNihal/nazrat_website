import { createHmac } from 'node:crypto';
import { timingSafeCompare } from './timingSafe';
import { getServerAdminClient } from './supabaseAdmin';

export function signWebhookPayload(secret: string, timestamp: string, rawBody: string): string {
  const mac = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex');
  return `t=${timestamp},v1=${mac}`;
}

export function verifyWebhookSignature(
  secret: string,
  signatureHeader: string | null | undefined,
  rawBody: string
): boolean {
  if (!secret || !signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((kv) => {
      const idx = kv.indexOf('=');
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ['', ''];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const expected = signWebhookPayload(secret, parts.t, rawBody);
  const expectedV1 = expected.split('v1=')[1] || '';
  return timingSafeCompare(parts.v1, expectedV1);
}

export async function dispatchOutboundWebhook(
  eventType: string,
  payload: Record<string, unknown>
): Promise<{ dispatched: number; failed: number }> {
  const sb = getServerAdminClient();
  let dispatched = 0;
  let failed = 0;

  try {
    const { data: subs, error } = await sb
      .from('erp_webhook_subscriptions')
      .select('*')
      .eq('is_active', true);

    if (error || !subs || subs.length === 0) {
      return { dispatched: 0, failed: 0 };
    }

    const matching = subs.filter(
      (s: any) => Array.isArray(s.events) && (s.events.includes(eventType) || s.events.includes('*'))
    );

    const bodyString = JSON.stringify({
      event: eventType,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    for (const sub of matching) {
      const ts = Math.floor(Date.now() / 1000).toString();
      const signingSecret = sub.signing_secret_enc || sub.secret_hash || '';
      const signature = signWebhookPayload(signingSecret, ts, bodyString);

      let statusCode: number | null = null;
      let responseBody = '';
      let deliveryStatus: 'delivered' | 'failed' = 'failed';

      try {
        const res = await fetch(sub.target_url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-nazrat-event': eventType,
            'x-nazrat-signature': signature,
          },
          body: bodyString,
          signal: AbortSignal.timeout(5000),
        });
        statusCode = res.status;
        responseBody = (await res.text()).slice(0, 500);
        if (res.ok) {
          deliveryStatus = 'delivered';
          dispatched++;
        } else {
          failed++;
        }
      } catch (err: any) {
        responseBody = err?.message || 'Network timeout';
        failed++;
      }

      await sb.from('erp_webhook_deliveries').insert({
        subscription_id: sub.id,
        event_type: eventType,
        payload,
        status_code: statusCode,
        response_body: responseBody,
        attempt_count: 1,
        status: deliveryStatus,
      });
    }
  } catch (err) {
    console.warn('[erpWebhooks] Dispatch failed:', err);
  }

  return { dispatched, failed };
}

export async function retryWebhookDelivery(deliveryId: string): Promise<{ ok: boolean; statusCode?: number }> {
  const sb = getServerAdminClient();
  const { data: delivery, error } = await sb
    .from('erp_webhook_deliveries')
    .select('*, sub:erp_webhook_subscriptions(*)')
    .eq('id', deliveryId)
    .single();

  if (error || !delivery || !delivery.sub) {
    return { ok: false };
  }

  const ts = Math.floor(Date.now() / 1000).toString();
  const bodyString = JSON.stringify({
    event: delivery.event_type,
    timestamp: new Date().toISOString(),
    data: delivery.payload,
  });
  const secret = delivery.sub.signing_secret_enc || delivery.sub.secret_hash || '';
  const signature = signWebhookPayload(secret, ts, bodyString);

  let statusCode = 0;
  let responseBody = '';
  let ok = false;

  try {
    const res = await fetch(delivery.sub.target_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-nazrat-event': delivery.event_type,
        'x-nazrat-signature': signature,
      },
      body: bodyString,
      signal: AbortSignal.timeout(5000),
    });
    statusCode = res.status;
    responseBody = (await res.text()).slice(0, 500);
    ok = res.ok;
  } catch (err: any) {
    responseBody = err?.message || 'Retry failed';
  }

  await sb
    .from('erp_webhook_deliveries')
    .update({
      status_code: statusCode || null,
      response_body: responseBody,
      attempt_count: (delivery.attempt_count || 1) + 1,
      status: ok ? 'delivered' : 'failed',
    })
    .eq('id', deliveryId);

  return { ok, statusCode };
}
