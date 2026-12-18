import { products as fallbackProducts } from '../../store/productData';
import { hashPhone, isInGlobalHoldout } from './core';
import type { GrowthEventName } from '../tracker';

export interface SyntheticSessionConfig {
  seed?: number;
  sessionsCount?: number;
  holdoutPct?: number;
  productIds?: string[];
}

export interface SyntheticEventRow {
  event_id: string;
  event_name: GrowthEventName;
  anonymous_id: string;
  session_id: string;
  phone_hash: string | null;
  product_id: string | null;
  query_text: string | null;
  traffic_source: string;
  device_type: string;
  sample_rate: number;
  in_holdout: boolean;
  properties: Record<string, unknown>;
  created_at: string;
}

export interface SyntheticIdentityRow {
  anonymous_id: string;
  phone_hash: string;
  source: string;
}

function createRng(seed: number) {
  let state = seed >>> 0 || 42;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const BANGLISH_QUERIES = [
  'kamiz',
  'koton saree',
  '3pc unstitched',
  'eid festive',
  'jomdani',
  'orna',
  'summer kurti',
  'choker pearl',
  'khussa shoes',
  'royal oud',
];

const TRAFFIC_SOURCES = [
  { name: 'facebook', weight: 0.52 },
  { name: 'instagram', weight: 0.24 },
  { name: 'whatsapp', weight: 0.1 },
  { name: 'direct', weight: 0.14 },
];

function pickWeighted(rand: () => number, items: Array<{ name: string; weight: number }>): string {
  const r = rand();
  let acc = 0;
  for (const item of items) {
    acc += item.weight;
    if (r <= acc) return item.name;
  }
  return items[items.length - 1].name;
}

/**
 * Deterministic synthetic Bangladesh boutique dataset generator for
 * pre-volume development, offline ranking eval, and automated Vitest checks.
 * Never embeds raw customer phone numbers in output event rows.
 */
export function generateSyntheticGrowthDataset(cfg: SyntheticSessionConfig = {}): {
  events: SyntheticEventRow[];
  identityLinks: SyntheticIdentityRow[];
  summary: {
    sessions: number;
    eventsCount: number;
    ordersPlaced: number;
    refusals: number;
    holdoutPctActual: number;
    identityMatchRatePct: number;
  };
} {
  const seed = cfg.seed ?? 20261218;
  const sessionsCount = Math.max(10, Math.min(2000, cfg.sessionsCount ?? 200));
  const holdoutPct = cfg.holdoutPct ?? 10;
  const productPool =
    cfg.productIds && cfg.productIds.length > 0
      ? cfg.productIds
      : fallbackProducts.map((p) => p.id);

  const rand = createRng(seed);
  const events: SyntheticEventRow[] = [];
  const identityLinks: SyntheticIdentityRow[] = [];
  const baseTime = Date.UTC(2026, 11, 1, 8, 0, 0);

  let holdoutSessions = 0;
  let stitchedSessions = 0;
  let ordersPlaced = 0;
  let refusals = 0;

  for (let i = 0; i < sessionsCount; i++) {
    const visitorIndex = i < sessionsCount * 0.7 ? i : Math.floor(rand() * (sessionsCount * 0.7));
    const anonymousId = `syn_anon_${seed}_${visitorIndex}`;
    const sessionId = `syn_sess_${seed}_${i}`;
    const inHoldout = isInGlobalHoldout(anonymousId, holdoutPct);
    if (inHoldout) holdoutSessions += 1;

    const trafficSource = pickWeighted(rand, TRAFFIC_SOURCES);
    const deviceType = rand() < 0.84 ? 'mobile' : 'desktop';
    const tsOffsetMs = Math.floor(rand() * 17 * 24 * 60 * 60 * 1000);
    const ts = (plusMin: number) => new Date(baseTime + tsOffsetMs + plusMin * 60_000).toISOString();

    const p1 = productPool[Math.floor(rand() * productPool.length)];
    const p2 = productPool[(productPool.indexOf(p1) + 1 + Math.floor(rand() * (productPool.length - 1))) % productPool.length];

    // 1. Optional search
    if (rand() < 0.45) {
      const q = BANGLISH_QUERIES[Math.floor(rand() * BANGLISH_QUERIES.length)];
      events.push({
        event_id: `syn_${seed}_${i}_search`,
        event_name: 'search',
        anonymous_id: anonymousId,
        session_id: sessionId,
        phone_hash: null,
        product_id: null,
        query_text: q,
        traffic_source: trafficSource,
        device_type: deviceType,
        sample_rate: 1.0,
        in_holdout: inHoldout,
        properties: { synthetic: true, results_count: 3 },
        created_at: ts(0),
      });
      if (rand() < 0.65) {
        events.push({
          event_id: `syn_${seed}_${i}_sclick`,
          event_name: 'search_result_click',
          anonymous_id: anonymousId,
          session_id: sessionId,
          phone_hash: null,
          product_id: p1,
          query_text: q,
          traffic_source: trafficSource,
          device_type: deviceType,
          sample_rate: 1.0,
          in_holdout: inHoldout,
          properties: { synthetic: true, position: 1 },
          created_at: ts(1),
        });
      }
    }

    // 2. Sampled impression + product view
    events.push({
      event_id: `syn_${seed}_${i}_imp1`,
      event_name: 'product_impression',
      anonymous_id: anonymousId,
      session_id: sessionId,
      phone_hash: null,
      product_id: p1,
      query_text: null,
      traffic_source: trafficSource,
      device_type: deviceType,
      sample_rate: 0.25,
      in_holdout: inHoldout,
      properties: { synthetic: true, surface: '/' },
      created_at: ts(2),
    });

    events.push({
      event_id: `syn_${seed}_${i}_view1`,
      event_name: 'product_viewed',
      anonymous_id: anonymousId,
      session_id: sessionId,
      phone_hash: null,
      product_id: p1,
      query_text: null,
      traffic_source: trafficSource,
      device_type: deviceType,
      sample_rate: 1.0,
      in_holdout: inHoldout,
      properties: { synthetic: true },
      created_at: ts(3),
    });

    // Wishlist or second view
    if (rand() < 0.2) {
      events.push({
        event_id: `syn_${seed}_${i}_wish`,
        event_name: 'wishlist_add',
        anonymous_id: anonymousId,
        session_id: sessionId,
        phone_hash: null,
        product_id: p1,
        query_text: null,
        traffic_source: trafficSource,
        device_type: deviceType,
        sample_rate: 1.0,
        in_holdout: inHoldout,
        properties: { synthetic: true },
        created_at: ts(4),
      });
    }

    // 3. Add to cart funnel (~28% view->ATC)
    if (rand() < 0.28) {
      events.push({
        event_id: `syn_${seed}_${i}_atc1`,
        event_name: 'add_to_cart',
        anonymous_id: anonymousId,
        session_id: sessionId,
        phone_hash: null,
        product_id: p1,
        query_text: null,
        traffic_source: trafficSource,
        device_type: deviceType,
        sample_rate: 1.0,
        in_holdout: inHoldout,
        properties: { synthetic: true },
        created_at: ts(5),
      });

      // Multi-item co-occurrence session
      if (rand() < 0.35 && p2 !== p1) {
        events.push({
          event_id: `syn_${seed}_${i}_atc2`,
          event_name: 'add_to_cart',
          anonymous_id: anonymousId,
          session_id: sessionId,
          phone_hash: null,
          product_id: p2,
          query_text: null,
          traffic_source: trafficSource,
          device_type: deviceType,
          sample_rate: 1.0,
          in_holdout: inHoldout,
          properties: { synthetic: true },
          created_at: ts(6),
        });
      }

      // Checkout start (~55% ATC->checkout)
      if (rand() < 0.55) {
        events.push({
          event_id: `syn_${seed}_${i}_chk`,
          event_name: 'checkout_start',
          anonymous_id: anonymousId,
          session_id: sessionId,
          phone_hash: null,
          product_id: p1,
          query_text: null,
          traffic_source: trafficSource,
          device_type: deviceType,
          sample_rate: 1.0,
          in_holdout: inHoldout,
          properties: { synthetic: true },
          created_at: ts(7),
        });

        // Order placed (~60% checkout->order)
        if (rand() < 0.6) {
          const fakePhone = `017${String(10000000 + (visitorIndex % 89999999)).padStart(8, '0')}`;
          const phoneHash = hashPhone(fakePhone)!;
          stitchedSessions += 1;
          ordersPlaced += 1;

          identityLinks.push({
            anonymous_id: anonymousId,
            phone_hash: phoneHash,
            source: 'order_placed',
          });

          const isPrepaid = rand() < 0.25;
          events.push({
            event_id: `syn_${seed}_${i}_ord`,
            event_name: 'order_placed',
            anonymous_id: anonymousId,
            session_id: sessionId,
            phone_hash: phoneHash,
            product_id: p1,
            query_text: null,
            traffic_source: trafficSource,
            device_type: deviceType,
            sample_rate: 1.0,
            in_holdout: inHoldout,
            properties: {
              synthetic: true,
              payment_method: isPrepaid ? 'bkash' : 'cod',
              city: rand() < 0.62 ? 'Dhaka' : 'Chattogram',
            },
            created_at: ts(8),
          });

          const refused = !isPrepaid && rand() < 0.14;
          if (refused) refusals += 1;
          events.push({
            event_id: `syn_${seed}_${i}_outcome`,
            event_name: refused ? 'order_refused' : 'order_delivered',
            anonymous_id: anonymousId,
            session_id: sessionId,
            phone_hash: phoneHash,
            product_id: p1,
            query_text: null,
            traffic_source: 'courier',
            device_type: 'server',
            sample_rate: 1.0,
            in_holdout: inHoldout,
            properties: { synthetic: true },
            created_at: ts(4320),
          });

          if (!refused && rand() < 0.25) {
            events.push({
              event_id: `syn_${seed}_${i}_rev`,
              event_name: 'review_submitted',
              anonymous_id: anonymousId,
              session_id: sessionId,
              phone_hash: phoneHash,
              product_id: p1,
              query_text: null,
              traffic_source: trafficSource,
              device_type: deviceType,
              sample_rate: 1.0,
              in_holdout: inHoldout,
              properties: { synthetic: true, rating: rand() < 0.8 ? 5 : 4 },
              created_at: ts(5000),
            });
          }
        }
      }
    }
  }

  return {
    events,
    identityLinks,
    summary: {
      sessions: sessionsCount,
      eventsCount: events.length,
      ordersPlaced,
      refusals,
      holdoutPctActual: Number(((holdoutSessions / sessionsCount) * 100).toFixed(1)),
      identityMatchRatePct: Number(((stitchedSessions / sessionsCount) * 100).toFixed(1)),
    },
  };
}
