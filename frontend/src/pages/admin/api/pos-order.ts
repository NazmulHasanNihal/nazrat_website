import type { APIRoute } from 'astro';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { dispatchOutboundWebhook } from '../../../lib/erpWebhooks';
import { triggerRevalidateAndSync } from '../../../lib/erpSync';

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getServerSession(cookies);
  if (!session.user || session.profile?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 });
  }

  try {
    const body = await request.json();
    const sb = getServerAdminClient();

    const { data, error } = await sb.rpc('create_order_atomic', {
      p_payload: {
        items: body.items,
        full_name: body.full_name,
        phone: body.phone,
        email: body.email || null,
        address: body.address,
        city: body.district || body.city || 'Dhaka',
        division: body.division || 'Dhaka',
        district: body.district || 'Dhaka',
        area: body.area || 'Banani',
        delivery_zone: body.delivery_zone || 'dhaka_metro',
        shipping_fee: body.shipping_fee,
        coupon_code: body.coupon_code || null,
        order_notes: body.order_notes || 'Manual DM / WhatsApp POS',
        payment_method: body.payment_method || 'cod',
        order_source: 'dm_pos',
        include_vat: Boolean(body.include_vat),
        actor_id: session.user.id,
      },
    });

    if (error || !data?.order_id) {
      throw new Error(error?.message || 'POS order creation failed');
    }

    const productIds = (body.items || []).map((i: any) => String(i.product_id));
    await Promise.all([
      sb.from('audit_logs').insert({
        admin_id: session.user.id,
        admin_email: session.user.email || null,
        action: 'create-dm-pos-order',
        entity: 'order',
        entity_id: String(data.order_id),
        detail: `DM POS order for ${body.full_name} (৳${data.total_amount})`,
      }),
      dispatchOutboundWebhook('order.created', {
        order_id: data.order_id,
        source: 'dm_pos',
        total_amount: data.total_amount,
      }),
      triggerRevalidateAndSync(productIds),
    ]);

    return new Response(JSON.stringify({ success: true, order: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'POS order failed' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
