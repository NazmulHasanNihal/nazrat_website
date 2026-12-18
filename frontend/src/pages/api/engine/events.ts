import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getServerSession } from '../../../lib/supabase';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import {
  getEngineConfig,
  hashEmail,
  hashPhone,
  isInGlobalHoldout,
} from '../../../lib/engine/core';

const ALLOWED_EVENTS = [
  'product_impression',
  'product_viewed',
  'add_to_cart',
  'remove_from_cart',
  'wishlist_add',
  'search',
  'search_result_click',
  'checkout_start',
  'order_placed',
  'order_delivered',
  'order_refused',
  'return_requested',
  'review_submitted',
] as const;

const eventSchema = z.object({
  eventId: z.string().max(128).optional(),
  eventName: z.enum(ALLOWED_EVENTS),
  productId: z.string().max(160).optional(),
  queryText: z.string().max(240).optional(),
  orderId: z.string().uuid().optional(),
  phone: z.string().max(40).optional(),
  email: z.string().max(254).optional(),
  trafficSource: z.string().max(48).optional(),
  deviceType: z.string().max(24).optional(),
  sampleRate: z.number().min(0.01).max(1).optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
});

const batchSchema = z.object({
  anonymousId: z.string().min(4).max(128).optional(),
  sessionId: z.string().max(128).optional(),
  events: z.array(eventSchema).min(1).max(30),
});

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const raw = await request.json();
    const parsed = batchSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid event payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const config = await getEngineConfig();
    if (!config.module_flags.data_collection) {
      return new Response(JSON.stringify({ ok: true, accepted: 0, disabled: true }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cookieAnon = cookies.get('nazrat_anon_id')?.value;
    const anonId = cookieAnon || parsed.data.anonymousId || crypto.randomUUID();
    if (!cookieAnon) {
      cookies.set('nazrat_anon_id', anonId, {
        path: '/',
        httpOnly: false,
        secure: import.meta.env.PROD,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    const consentCookie = cookies.get('nazrat_consent')?.value;
    let analyticsGranted = true;
    if (consentCookie) {
      try {
        analyticsGranted = JSON.parse(decodeURIComponent(consentCookie))?.a !== 0;
      } catch {
        analyticsGranted = true;
      }
    }

    const session = await getServerSession(cookies);
    const userId = session.user?.id || null;
    const inHoldout = isInGlobalHoldout(anonId, config.holdout_percentage);

    const rowsToInsert: any[] = [];
    const identityRows: any[] = [];
    const viewedProductIds: string[] = [];

    for (const ev of parsed.data.events) {
      const isTransactional =
        ev.eventName === 'checkout_start' ||
        ev.eventName === 'order_placed' ||
        ev.eventName === 'review_submitted';

      if (!isTransactional && !analyticsGranted) continue;

      const phoneHash = hashPhone(ev.phone);
      const emailHash = hashEmail(ev.email);

      if (phoneHash || emailHash || userId) {
        identityRows.push({
          anonymous_id: anonId,
          phone_hash: phoneHash,
          email_hash: emailHash,
          user_id: userId,
          source: ev.eventName,
          updated_at: new Date().toISOString(),
        });
      }

      if (ev.eventName === 'product_viewed' && ev.productId) {
        viewedProductIds.push(ev.productId);
      }

      rowsToInsert.push({
        event_id: ev.eventId || crypto.randomUUID(),
        event_name: ev.eventName,
        anonymous_id: anonId,
        session_id: parsed.data.sessionId || null,
        user_id: userId,
        phone_hash: phoneHash,
        product_id: ev.productId || null,
        query_text: ev.queryText || null,
        order_id: ev.orderId || null,
        traffic_source: ev.trafficSource || 'direct',
        device_type: ev.deviceType || 'mobile',
        sample_rate: ev.sampleRate ?? 1.0,
        in_holdout: inHoldout,
        properties: ev.properties || {},
      });
    }

    if (rowsToInsert.length === 0) {
      return new Response(JSON.stringify({ ok: true, accepted: 0 }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sb = getServerAdminClient();
    const tasks: PromiseLike<unknown>[] = [
      sb.from('events').upsert(rowsToInsert, { onConflict: 'event_id', ignoreDuplicates: true }),
    ];

    if (identityRows.length > 0) {
      // Best-effort identity stitching (anon -> hashed phone / user)
      for (const link of identityRows) {
        tasks.push(sb.from('identity_links').insert(link).then(() => {}, () => {}));
      }
    }

    // Maintain recent product views on user_features for instant real RecentlyViewed & Stage A
    if (viewedProductIds.length > 0) {
      const subjectKey = `anon:${anonId}`;
      const { data: existingUf } = await sb
        .from('user_features')
        .select('last_viewed_product_ids')
        .eq('subject_key', subjectKey)
        .maybeSingle();

      const existingIds: string[] = Array.isArray(existingUf?.last_viewed_product_ids)
        ? existingUf.last_viewed_product_ids
        : [];
      const merged = Array.from(new Set([...viewedProductIds.reverse(), ...existingIds])).slice(0, 12);

      tasks.push(
        sb.from('user_features').upsert(
          {
            subject_key: subjectKey,
            anonymous_id: anonId,
            user_id: userId,
            last_viewed_product_ids: merged,
            traffic_source: rowsToInsert[0]?.traffic_source || 'direct',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'subject_key' }
        )
      );
    }

    await Promise.allSettled(tasks);

    return new Response(JSON.stringify({ ok: true, accepted: rowsToInsert.length, inHoldout }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
