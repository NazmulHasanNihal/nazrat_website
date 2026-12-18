import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../../../lib/supabaseAdmin';
import { timingSafeCompare } from '../../../../lib/timingSafe';
import { dispatchOutboundWebhook } from '../../../../lib/erpWebhooks';
import { hashPhone } from '../../../../lib/engine/core';

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.STEADFAST_WEBHOOK_SECRET;
  const provided =
    request.headers.get('x-steadfast-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (secret && !timingSafeCompare(provided, secret)) {
    return new Response(JSON.stringify({ error: 'Invalid Steadfast webhook secret' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const payload = await request.json();
    const consignmentId = String(payload.consignment_id || '');
    const invoice = String(payload.invoice || '');
    const rawStatus = String(payload.status || '').toLowerCase();
    const codAmount = Number(payload.cod_amount || 0);
    const deliveryFee = Number(payload.delivery_charge || 0);

    const sb = getServerAdminClient();

    // Locate shipment by consignment_id or order_id (invoice)
    const { data: shipment } = await sb
      .from('courier_shipments')
      .select('id, order_id')
      .or(
        [
          consignmentId ? `consignment_id.eq.${consignmentId}` : '',
          invoice ? `order_id.eq.${invoice}` : '',
        ]
          .filter(Boolean)
          .join(',')
      )
      .maybeSingle();

    const orderId = shipment?.order_id || invoice;
    if (!orderId) {
      return new Response(JSON.stringify({ ok: true, ignored: true }), { status: 200 });
    }

    if (shipment) {
      await sb
        .from('courier_shipments')
        .update({
          status: rawStatus || 'updated',
          cod_amount: codAmount || undefined,
          delivery_fee: deliveryFee || undefined,
          raw_response: payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', shipment.id);
    }

    if (rawStatus === 'delivered' || rawStatus === 'partial_delivered') {
      await sb.from('orders').update({ status: 'Delivered' }).eq('id', orderId);
      const { data: ord } = await sb.from('orders').select('phone, user_id, total_amount').eq('id', orderId).maybeSingle();
      await sb.from('events').upsert({
        event_id: `sf_delivered_${orderId}`,
        event_name: 'order_delivered',
        anonymous_id: ord?.user_id ? `usr_${ord.user_id}` : `ord_${orderId}`,
        user_id: ord?.user_id || null,
        phone_hash: hashPhone(ord?.phone),
        order_id: orderId,
        traffic_source: 'courier',
        properties: { provider: 'steadfast', total_amount: ord?.total_amount },
      }, { onConflict: 'event_id', ignoreDuplicates: true }).then(() => {}, () => {});
      await dispatchOutboundWebhook('order.status_changed', { order_id: orderId, status: 'Delivered', provider: 'steadfast' });
    } else if (rawStatus === 'cancelled' || rawStatus === 'returned' || rawStatus === 'unknown') {
      await sb.rpc('process_order_rto', {
        p_order_id: orderId,
        p_return_fee: deliveryFee,
        p_restock: true,
      });
      const { data: ord } = await sb.from('orders').select('phone, user_id, total_amount').eq('id', orderId).maybeSingle();
      await sb.from('events').upsert({
        event_id: `sf_refused_${orderId}`,
        event_name: rawStatus === 'returned' ? 'return_requested' : 'order_refused',
        anonymous_id: ord?.user_id ? `usr_${ord.user_id}` : `ord_${orderId}`,
        user_id: ord?.user_id || null,
        phone_hash: hashPhone(ord?.phone),
        order_id: orderId,
        traffic_source: 'courier',
        properties: { provider: 'steadfast', raw_status: rawStatus, total_amount: ord?.total_amount },
      }, { onConflict: 'event_id', ignoreDuplicates: true }).then(() => {}, () => {});
      await dispatchOutboundWebhook('order.status_changed', { order_id: orderId, status: 'Returned', provider: 'steadfast' });
    }

    return new Response(JSON.stringify({ success: true, orderId, status: rawStatus }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('[webhooks/steadfast] Error:', err);
    return new Response(JSON.stringify({ error: err?.message || 'Webhook processing error' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
