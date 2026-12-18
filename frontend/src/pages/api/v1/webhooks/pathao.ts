import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../../../lib/supabaseAdmin';
import { timingSafeCompare } from '../../../../lib/timingSafe';
import { dispatchOutboundWebhook } from '../../../../lib/erpWebhooks';
import { hashPhone } from '../../../../lib/engine/core';

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.PATHAO_WEBHOOK_SECRET;
  const provided =
    request.headers.get('x-pathao-signature') ||
    request.headers.get('x-webhook-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (secret && !timingSafeCompare(provided, secret)) {
    return new Response(JSON.stringify({ error: 'Invalid Pathao webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const payload = await request.json();
    const consignmentId = String(payload.consignment_id || '');
    const orderId = String(payload.merchant_order_id || '');
    const eventName = String(payload.event || payload.order_status || '').toLowerCase();
    const deliveryFee = Number(payload.delivery_fee || 0);

    const sb = getServerAdminClient();
    const { data: shipment } = await sb
      .from('courier_shipments')
      .select('id, order_id')
      .or(
        [
          consignmentId ? `consignment_id.eq.${consignmentId}` : '',
          orderId ? `order_id.eq.${orderId}` : '',
        ]
          .filter(Boolean)
          .join(',')
      )
      .maybeSingle();

    const resolvedOrderId = shipment?.order_id || orderId;
    if (!resolvedOrderId) {
      return new Response(JSON.stringify({ ok: true, ignored: true }), { status: 200 });
    }

    if (shipment) {
      await sb
        .from('courier_shipments')
        .update({
          status: eventName || 'updated',
          delivery_fee: deliveryFee || undefined,
          raw_response: payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', shipment.id);
    }

    if (eventName.includes('delivered')) {
      await sb.from('orders').update({ status: 'Delivered' }).eq('id', resolvedOrderId);
      const { data: ord } = await sb.from('orders').select('phone, user_id, total_amount').eq('id', resolvedOrderId).maybeSingle();
      await sb.from('events').upsert({
        event_id: `pth_delivered_${resolvedOrderId}`,
        event_name: 'order_delivered',
        anonymous_id: ord?.user_id ? `usr_${ord.user_id}` : `ord_${resolvedOrderId}`,
        user_id: ord?.user_id || null,
        phone_hash: hashPhone(ord?.phone),
        order_id: resolvedOrderId,
        traffic_source: 'courier',
        properties: { provider: 'pathao', total_amount: ord?.total_amount },
      }, { onConflict: 'event_id', ignoreDuplicates: true }).then(() => {}, () => {});
      await dispatchOutboundWebhook('order.status_changed', {
        order_id: resolvedOrderId,
        status: 'Delivered',
        provider: 'pathao',
      });
    } else if (eventName.includes('return') || eventName.includes('cancel')) {
      await sb.rpc('process_order_rto', {
        p_order_id: resolvedOrderId,
        p_return_fee: deliveryFee,
        p_restock: true,
      });
      const { data: ord } = await sb.from('orders').select('phone, user_id, total_amount').eq('id', resolvedOrderId).maybeSingle();
      await sb.from('events').upsert({
        event_id: `pth_refused_${resolvedOrderId}`,
        event_name: eventName.includes('return') ? 'return_requested' : 'order_refused',
        anonymous_id: ord?.user_id ? `usr_${ord.user_id}` : `ord_${resolvedOrderId}`,
        user_id: ord?.user_id || null,
        phone_hash: hashPhone(ord?.phone),
        order_id: resolvedOrderId,
        traffic_source: 'courier',
        properties: { provider: 'pathao', raw_event: eventName, total_amount: ord?.total_amount },
      }, { onConflict: 'event_id', ignoreDuplicates: true }).then(() => {}, () => {});
      await dispatchOutboundWebhook('order.status_changed', {
        order_id: resolvedOrderId,
        status: 'Returned',
        provider: 'pathao',
      });
    }

    return new Response(JSON.stringify({ success: true, orderId: resolvedOrderId, event: eventName }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('[webhooks/pathao] Error:', err);
    return new Response(JSON.stringify({ error: err?.message || 'Webhook processing error' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
