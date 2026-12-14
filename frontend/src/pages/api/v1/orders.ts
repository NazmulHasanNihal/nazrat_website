import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { logErpApiAudit, verifyErpApiKey } from '../../../lib/erpAuth';
import { dispatchOutboundWebhook } from '../../../lib/erpWebhooks';

export const GET: APIRoute = async ({ request }) => {
  const auth = await verifyErpApiKey(request, 'orders:read');
  if (!auth.authorized) {
    return new Response(JSON.stringify({ error: auth.reason || 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get('status') || 'Pending';
  const sb = getServerAdminClient();

  const { data, error } = await sb
    .from('orders')
    .select('*, order_items(*)')
    .eq('status', statusFilter)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error fetching orders:`, error);
    return new Response(
      JSON.stringify({ error: 'An internal server error occurred.', correlationId }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ orders: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const PATCH: APIRoute = async ({ request }) => {
  const auth = await verifyErpApiKey(request, 'orders:write');
  if (!auth.authorized) {
    return new Response(JSON.stringify({ error: auth.reason || 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const { order_id, status, tracking_number, courier_name } = body;

    if (!order_id || !status) {
      return new Response(JSON.stringify({ error: 'Missing order_id or status' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const updateData: Record<string, unknown> = { status };
    if (tracking_number !== undefined) updateData.tracking_number = tracking_number;
    if (courier_name !== undefined) updateData.courier_name = courier_name;

    const sb = getServerAdminClient();
    const { data, error } = await sb
      .from('orders')
      .update(updateData)
      .eq('id', order_id)
      .select()
      .single();

    if (error) throw error;

    await Promise.all([
      logErpApiAudit('erp-update-order', 'order', String(order_id), `Status=${status} via ${auth.keyName}`),
      dispatchOutboundWebhook('order.status_changed', {
        order_id,
        status,
        tracking_number: data?.tracking_number || null,
      }),
    ]);

    return new Response(JSON.stringify({ success: true, order: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error updating order:`, err);
    return new Response(
      JSON.stringify({ error: 'An internal server error occurred.', correlationId }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
