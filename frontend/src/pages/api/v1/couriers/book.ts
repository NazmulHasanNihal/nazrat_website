import type { APIRoute } from 'astro';
import { getServerSession } from '../../../../lib/supabase';
import { getServerAdminClient } from '../../../../lib/supabaseAdmin';

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getServerSession(cookies);
  if (!session.user || session.profile?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { orderId, provider } = await request.json();
    if (!orderId || !['steadfast', 'pathao', 'manual'].includes(provider)) {
      return new Response(JSON.stringify({ error: 'Valid orderId and provider required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sb = getServerAdminClient();
    const { data: order, error: orderErr } = await sb
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: 'Order not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const codAmount = order.payment_method === 'bkash' && order.payment_status === 'Completed'
      ? 0
      : Number(order.total_amount || 0);

    let consignmentId = '';
    let trackingCode = '';
    let deliveryFee = Number(order.shipping_fee || 80);
    let rawResponse: Record<string, unknown> = {};
    let mode: 'live' | 'unconfigured' = 'live';

    if (provider === 'steadfast') {
      const apiKey = import.meta.env.STEADFAST_API_KEY;
      const secretKey = import.meta.env.STEADFAST_SECRET_KEY;

      if (!apiKey || !secretKey) {
        mode = 'unconfigured';
        consignmentId = `SF-PENDING-${order.id.slice(0, 8).toUpperCase()}`;
        trackingCode = consignmentId;
        rawResponse = { note: 'STEADFAST_API_KEY / STEADFAST_SECRET_KEY not configured; recorded locally.' };
      } else {
        const res = await fetch('https://portal.packzy.com/api/v1/create_order', {
          method: 'POST',
          headers: {
            'Api-Key': apiKey,
            'Secret-Key': secretKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            invoice: order.id,
            recipient_name: order.full_name,
            recipient_phone: order.phone,
            recipient_address: `${order.address}${order.area ? ', ' + order.area : ''}, ${order.city || 'Dhaka'}`,
            cod_amount: codAmount,
            note: order.order_notes || 'NAZRAT Boutique Parcel',
          }),
        });
        const data = await res.json();
        rawResponse = data;
        if (!res.ok || !data?.consignment?.consignment_id) {
          throw new Error(data?.message || 'Steadfast booking failed');
        }
        consignmentId = String(data.consignment.consignment_id);
        trackingCode = String(data.consignment.tracking_code || consignmentId);
      }
    } else if (provider === 'pathao') {
      const token = import.meta.env.PATHAO_ACCESS_TOKEN;
      const storeId = import.meta.env.PATHAO_STORE_ID;

      if (!token || !storeId) {
        mode = 'unconfigured';
        consignmentId = `PTH-PENDING-${order.id.slice(0, 8).toUpperCase()}`;
        trackingCode = consignmentId;
        rawResponse = { note: 'PATHAO_ACCESS_TOKEN / PATHAO_STORE_ID not configured; recorded locally.' };
      } else {
        const res = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            store_id: Number(storeId),
            merchant_order_id: order.id,
            recipient_name: order.full_name,
            recipient_phone: order.phone,
            recipient_address: `${order.address}, ${order.city || 'Dhaka'}`,
            delivery_type: 48,
            item_type: 2,
            item_quantity: 1,
            item_weight: 0.5,
            amount_to_collect: codAmount,
          }),
        });
        const data = await res.json();
        rawResponse = data;
        if (!res.ok || !data?.data?.consignment_id) {
          throw new Error(data?.message || 'Pathao booking failed');
        }
        consignmentId = String(data.data.consignment_id);
        trackingCode = consignmentId;
        deliveryFee = Number(data.data.delivery_fee || deliveryFee);
      }
    } else {
      consignmentId = `MAN-${order.id.slice(0, 8).toUpperCase()}`;
      trackingCode = consignmentId;
      rawResponse = { manual: true };
    }

    const { data: shipment, error: shipErr } = await sb
      .from('courier_shipments')
      .insert({
        order_id: order.id,
        provider,
        consignment_id: consignmentId,
        tracking_code: trackingCode,
        cod_amount: codAmount,
        delivery_fee: deliveryFee,
        status: mode === 'live' ? 'booked' : 'pending_credentials',
        raw_response: rawResponse,
      })
      .select()
      .single();

    if (shipErr) throw shipErr;

    await sb
      .from('orders')
      .update({
        status: 'Shipped',
        courier_name: provider,
        tracking_number: trackingCode,
      })
      .eq('id', order.id);

    await sb.from('audit_logs').insert({
      admin_id: session.user.id,
      admin_email: session.user.email || null,
      action: 'book-courier',
      entity: 'order',
      entity_id: order.id,
      detail: `Booked ${provider} (${trackingCode}, mode=${mode})`,
    });

    return new Response(
      JSON.stringify({ success: true, mode, shipment, consignmentId, trackingCode }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    console.error('[couriers/book] Error:', err);
    return new Response(JSON.stringify({ error: err?.message || 'Booking failed' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
