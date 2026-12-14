import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { hashErpKey } from '../../../lib/erpAuth';
import { retryWebhookDelivery } from '../../../lib/erpWebhooks';

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getServerSession(cookies);
  if (!session.user || session.profile?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 });
  }

  try {
    const body = await request.json();
    const sb = getServerAdminClient();

    if (body.action === 'retry' && body.deliveryId) {
      const result = await retryWebhookDelivery(String(body.deliveryId));
      return new Response(JSON.stringify({ success: true, ...result }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'toggle' && body.id) {
      const { error } = await sb
        .from('erp_webhook_subscriptions')
        .update({ is_active: Boolean(body.is_active) })
        .eq('id', body.id);
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!body.name || !body.target_url) {
      return new Response(JSON.stringify({ error: 'Name and target_url are required' }), { status: 400 });
    }

    const secret = `whsec_${randomBytes(20).toString('hex')}`;
    const events = Array.isArray(body.events) && body.events.length > 0
      ? body.events
      : ['order.created', 'order.status_changed', 'inventory.updated', 'inventory.out_of_stock'];

    const { data, error } = await sb
      .from('erp_webhook_subscriptions')
      .insert({
        name: String(body.name).trim(),
        target_url: String(body.target_url).trim(),
        secret_hash: hashErpKey(secret),
        signing_secret_enc: secret,
        events,
      })
      .select('id, name, target_url, events, is_active, created_at')
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ success: true, subscription: data, signingSecret: secret }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Webhook error' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
