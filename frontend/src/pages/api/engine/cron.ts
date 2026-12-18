import type { APIRoute } from 'astro';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { timingSafeCompare } from '../../../lib/timingSafe';
import { invalidateEngineConfigCache } from '../../../lib/engine/core';

export const POST: APIRoute = async ({ request, cookies }) => {
  const cronSecret = import.meta.env.GROWTH_CRON_SECRET || import.meta.env.INTERNAL_API_SECRET;
  const authHeader =
    request.headers.get('x-cron-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  let authorized = Boolean(cronSecret && timingSafeCompare(authHeader, cronSecret));
  if (!authorized) {
    const session = await getServerSession(cookies);
    authorized = Boolean(session.user && session.profile?.role === 'admin');
  }

  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const job = body?.job === 'backfill' ? 'backfill_growth_events' : 'recompute_growth_features';
    const sb = getServerAdminClient();
    const { data, error } = await sb.rpc(job);
    if (error) throw error;

    invalidateEngineConfigCache();

    return new Response(JSON.stringify({ ok: true, job, result: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Cron execution failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
