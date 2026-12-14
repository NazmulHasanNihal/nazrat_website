import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../lib/supabaseAdmin';

export const prerender = false;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.orderId || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();

    if (!orderId || !email || !UUID_REGEX.test(orderId)) {
      return new Response(
        JSON.stringify({ error: 'Please provide a valid Order ID (UUID) and billing email address.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const sb = getServerAdminClient();
    const { data, error } = await sb
      .from('orders')
      .select(
        'id, created_at, status, subtotal, shipping_fee, discount_amount, total_amount, courier_name, tracking_number, tracking_url, order_items(id, title, quantity, price, image_url)'
      )
      .eq('id', orderId)
      .ilike('email', email)
      .maybeSingle();

    if (error) {
      return new Response(JSON.stringify({ error: 'Unable to look up order right now.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!data) {
      return new Response(
        JSON.stringify({ error: 'Order not found. Please check your Order ID and Email.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ order: data }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
