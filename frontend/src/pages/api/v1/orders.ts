import type { APIRoute } from 'astro';
import { supabase } from '../../../lib/supabase';

// Helper to check API Key
function isAuthorized(request: Request) {
  const apiKey = request.headers.get('x-erp-api-key');
  // In production, this should be an environment variable.
  const expectedKey = import.meta.env.ERP_API_KEY;
  if (!expectedKey) return false;
  return apiKey === expectedKey;
}

export const GET: APIRoute = async ({ request }) => {
  if (!isAuthorized(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }

  // Fetch pending orders for the ERP
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('status', 'Pending');

  if (error) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error fetching orders:`, error);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }

  return new Response(JSON.stringify({ orders: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
};

export const PATCH: APIRoute = async ({ request }) => {
  if (!isAuthorized(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }

  try {
    const body = await request.json();
    const { order_id, status, tracking_number } = body;

    if (!order_id || !status) {
      return new Response(JSON.stringify({ error: 'Missing order_id or status' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    const updateData: any = { status };
    if (tracking_number !== undefined) updateData.tracking_number = tracking_number;

    const { data, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', order_id)
      .select()
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ success: true, order: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error updating order:`, err);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
