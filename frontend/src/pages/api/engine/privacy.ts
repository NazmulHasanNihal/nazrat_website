import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { hashPhone } from '../../../lib/engine/core';

const ANON_COOKIE = 'nazrat_anon_id';
const CONSENT_COOKIE = 'nazrat_consent';

const postSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('consent'),
    analytics_granted: z.boolean(),
    marketing_granted: z.boolean(),
    personalization_granted: z.boolean(),
  }),
  z.object({
    action: z.literal('delete'),
    phone: z.string().optional(),
  }),
]);

export const GET: APIRoute = async ({ cookies }) => {
  const anonId = cookies.get(ANON_COOKIE)?.value || null;
  const session = await getServerSession(cookies);
  const userId = session.user?.id || null;

  if (!anonId && !userId) {
    return new Response(JSON.stringify({ consent: null, events: [], features: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const sb = getServerAdminClient();
    const orParts = [
      ...(anonId ? [`anonymous_id.eq.${anonId}`] : []),
      ...(userId ? [`user_id.eq.${userId}`] : []),
    ];

    const [{ data: consent }, { data: events }, { data: features }] = await Promise.all([
      anonId
        ? sb.from('consent_preferences').select('analytics_granted, marketing_granted, personalization_granted, updated_at').eq('anonymous_id', anonId).maybeSingle()
        : Promise.resolve({ data: null }),
      orParts.length > 0
        ? sb
            .from('events')
            .select('event_name, product_id, query_text, traffic_source, device_type, created_at')
            .or(orParts.join(','))
            .order('created_at', { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [] }),
      orParts.length > 0
        ? sb
            .from('user_features')
            .select('rfm_segment, frequency, monetary_bdt, last_viewed_product_ids, opt_out, updated_at')
            .or(orParts.join(','))
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    return new Response(
      JSON.stringify({
        exported_at: new Date().toISOString(),
        subject: { anonymous_id: anonId, user_id: userId },
        consent: consent || null,
        features: features || null,
        events: events || [],
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="nazrat-my-data.json"',
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Export failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid privacy payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    let anonId = cookies.get(ANON_COOKIE)?.value || '';
    if (!anonId) {
      anonId = crypto.randomUUID();
      cookies.set(ANON_COOKIE, anonId, {
        path: '/',
        httpOnly: false,
        secure: import.meta.env.PROD,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    const session = await getServerSession(cookies);
    const userId = session.user?.id || null;
    const sb = getServerAdminClient();

    if (parsed.data.action === 'consent') {
      const { analytics_granted, marketing_granted, personalization_granted } = parsed.data;
      const cookieVal = JSON.stringify({
        a: analytics_granted ? 1 : 0,
        m: marketing_granted ? 1 : 0,
        p: personalization_granted ? 1 : 0,
      });

      cookies.set(CONSENT_COOKIE, cookieVal, {
        path: '/',
        httpOnly: false,
        secure: import.meta.env.PROD,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 180,
      });

      await sb
        .from('consent_preferences')
        .upsert(
          {
            anonymous_id: anonId,
            user_id: userId,
            analytics_granted,
            marketing_granted,
            personalization_granted,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'anonymous_id' }
        )
        .then(() => {}, () => {});

      return new Response(JSON.stringify({ ok: true, anonymous_id: anonId }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Delete / erase behavioral profile & consent
    const phoneHash = parsed.data.phone ? hashPhone(parsed.data.phone) : null;
    const { data: result, error } = await sb.rpc('delete_or_anonymize_customer_data', {
      p_anonymous_id: anonId,
      p_phone_hash: phoneHash,
      p_user_id: userId,
    });

    if (error) {
      // Best-effort cleanup if RPC isn't yet present
      await Promise.all([
        sb.from('events').delete().eq('anonymous_id', anonId),
        sb.from('identity_links').delete().eq('anonymous_id', anonId),
        sb.from('consent_preferences').delete().eq('anonymous_id', anonId),
      ]);
    }

    cookies.delete(CONSENT_COOKIE, { path: '/' });
    cookies.delete(ANON_COOKIE, { path: '/' });

    return new Response(JSON.stringify({ ok: true, deleted: result || true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Privacy action failed' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
