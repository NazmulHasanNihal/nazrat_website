import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getServerSession } from '../../lib/supabase';
import { getServerAdminClient } from '../../lib/supabaseAdmin';

const ALLOWED_TYPES = [
  'pdp_dwell',
  'image_zoom',
  'scroll_depth',
  'cart_add',
  'cart_remove',
  'coupon_attempt',
  'checkout_step',
  'search_zero_results',
] as const;

const payloadSchema = z.object({
  uid: z.string().min(4).max(128).optional(),
  context: z
    .object({
      network_type: z.string().max(32).optional(),
      utm_source: z.string().max(64).optional(),
      utm_campaign: z.string().max(96).optional(),
      top_fabric: z.string().max(48).optional(),
      top_color: z.string().max(48).optional(),
      price_affinity: z.enum(['budget', 'mid', 'premium']).optional(),
    })
    .optional(),
  events: z
    .array(
      z.object({
        event_type: z.enum(ALLOWED_TYPES),
        product_id: z.string().max(160).nullable().optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .min(1)
    .max(25),
});

function inferDeviceType(ua: string): string {
  const lower = ua.toLowerCase();
  if (/ipad|tablet/.test(lower)) return 'tablet';
  if (/mobile|android|iphone/.test(lower)) return 'mobile';
  return 'desktop';
}

function decodeHeaderCity(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw).slice(0, 64);
  } catch {
    return raw.slice(0, 64);
  }
}

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const raw = await request.json();
    const parsed = payloadSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid telemetry payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cookieUid = cookies.get('nazrat_uid')?.value;
    const anonId = cookieUid || parsed.data.uid || crypto.randomUUID();
    if (!cookieUid) {
      cookies.set('nazrat_uid', anonId, {
        path: '/',
        httpOnly: false,
        secure: import.meta.env.PROD,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    const session = await getServerSession(cookies);
    const linkedUserId = session.user?.id || null;

    const ua = request.headers.get('user-agent') || '';
    const city = decodeHeaderCity(request.headers.get('x-vercel-ip-city'));
    const country = request.headers.get('x-vercel-ip-country')?.slice(0, 8) || null;
    const deviceType = inferDeviceType(ua);
    const ctx = parsed.data.context || {};

    const sb = getServerAdminClient();

    // Upsert silent anonymous profile (only overwrite non-null context fields)
    const profileUpsert: Record<string, unknown> = {
      id: anonId,
      device_type: deviceType,
      last_seen_at: new Date().toISOString(),
    };
    if (ctx.top_fabric) profileUpsert.top_fabric = ctx.top_fabric;
    if (ctx.top_color) profileUpsert.top_color = ctx.top_color;
    if (ctx.price_affinity) profileUpsert.price_affinity = ctx.price_affinity;
    if (city) profileUpsert.city = city;
    if (country) profileUpsert.country = country;
    if (ctx.network_type) profileUpsert.network_type = ctx.network_type;
    if (ctx.utm_source) profileUpsert.utm_source = ctx.utm_source;
    if (ctx.utm_campaign) profileUpsert.utm_campaign = ctx.utm_campaign;
    if (linkedUserId) profileUpsert.linked_user_id = linkedUserId;

    await sb.from('anonymous_profiles').upsert(profileUpsert, { onConflict: 'id' });

    const eventRows = parsed.data.events.map((ev) => ({
      anon_id: anonId,
      event_type: ev.event_type,
      product_id: ev.product_id || null,
      metadata: ev.metadata || {},
    }));

    const { error: insertErr } = await sb.from('behavior_events').insert(eventRows);
    if (insertErr) {
      throw insertErr;
    }

    return new Response(JSON.stringify({ ok: true, accepted: eventRows.length }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    // Graceful no-crash fallback if schema_v30_telemetry hasn't been applied yet
    return new Response(JSON.stringify({ ok: true, accepted: 0 }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
