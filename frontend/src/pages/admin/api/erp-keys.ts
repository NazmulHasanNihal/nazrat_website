import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { hashErpKey } from '../../../lib/erpAuth';

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getServerSession(cookies);
  if (!session.user || session.profile?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 });
  }

  try {
    const { action, name, scopes, id } = await request.json();
    const sb = getServerAdminClient();

    if (action === 'revoke' && id) {
      const { error } = await sb
        .from('erp_api_keys')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;

      await sb.from('audit_logs').insert({
        admin_id: session.user.id,
        admin_email: session.user.email || null,
        action: 'revoke-erp-key',
        entity: 'erp_api_key',
        entity_id: String(id),
        detail: 'Revoked ERP API key',
      });

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!name || !String(name).trim()) {
      return new Response(JSON.stringify({ error: 'Key name is required' }), { status: 400 });
    }

    const rawKey = `nzt_live_${randomBytes(24).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 16);
    const keyHash = hashErpKey(rawKey);
    const validScopes = Array.isArray(scopes) && scopes.length > 0
      ? scopes
      : ['orders:read', 'orders:write', 'inventory:write', 'products:sync'];

    const { data, error } = await sb
      .from('erp_api_keys')
      .insert({
        name: String(name).trim(),
        key_prefix: keyPrefix,
        key_hash: keyHash,
        scopes: validScopes,
        created_by: session.user.id,
      })
      .select('id, name, key_prefix, scopes, is_active, created_at')
      .single();

    if (error) throw error;

    await sb.from('audit_logs').insert({
      admin_id: session.user.id,
      admin_email: session.user.email || null,
      action: 'create-erp-key',
      entity: 'erp_api_key',
      entity_id: data.id,
      detail: `Created key ${data.name} (${keyPrefix}...)`,
    });

    return new Response(JSON.stringify({ success: true, key: data, rawKey }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Failed to manage ERP key' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
