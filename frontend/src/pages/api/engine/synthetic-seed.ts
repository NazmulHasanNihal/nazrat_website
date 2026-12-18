import type { APIRoute } from 'astro';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { generateSyntheticGrowthDataset } from '../../../lib/engine/synthetic';

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getServerSession(cookies);
  if (!session.user || session.profile?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const sessionsCount = Math.max(20, Math.min(500, Number(body?.sessionsCount) || 150));

    const sb = getServerAdminClient();
    const { data: prodRows } = await sb.from('products').select('id').limit(50);
    const productIds = (prodRows || []).map((p: any) => p.id).filter(Boolean);

    const dataset = generateSyntheticGrowthDataset({
      sessionsCount,
      productIds,
    });

    const { error: evErr } = await sb
      .from('events')
      .upsert(dataset.events, { onConflict: 'event_id', ignoreDuplicates: true });
    if (evErr) throw evErr;

    for (const link of dataset.identityLinks) {
      await sb.from('identity_links').insert(link).then(() => {}, () => {});
    }

    await sb.rpc('recompute_growth_features').then(() => {}, () => {});

    return new Response(
      JSON.stringify({
        ok: true,
        insertedEvents: dataset.events.length,
        identityLinks: dataset.identityLinks.length,
        summary: dataset.summary,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Synthetic seed failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
