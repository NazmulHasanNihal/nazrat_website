export type TelemetryEventType =
  | 'pdp_dwell'
  | 'image_zoom'
  | 'scroll_depth'
  | 'cart_add'
  | 'cart_remove'
  | 'coupon_attempt'
  | 'checkout_step'
  | 'search_zero_results';

export interface LocalTasteProfile {
  recently_viewed_ids: string[];
  fabric_scores: Record<string, number>;
  color_scores?: Record<string, number>;
  price_affinity: 'budget' | 'mid' | 'premium';
}

export interface TelemetryEventInput {
  event_type: TelemetryEventType;
  product_id?: string | null;
  metadata?: Record<string, unknown>;
}

const UID_KEY = 'nazrat_uid';
const TASTE_KEY = 'nazrat_taste_profile_v1';
const ENDPOINT = '/api/telemetry';

let eventQueue: TelemetryEventInput[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let pdpTrackerCleanup: (() => void) | null = null;
let lifecycleHooked = false;

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'nuid_' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const hit = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.split('=')[1]) : null;
}

export function getNazratUid(): string {
  if (typeof window === 'undefined') return '';
  let uid = '';
  try {
    uid = localStorage.getItem(UID_KEY) || readCookie(UID_KEY) || '';
    if (!uid) uid = makeId();
    localStorage.setItem(UID_KEY, uid);
    document.cookie = `${UID_KEY}=${encodeURIComponent(uid)}; SameSite=Lax; Path=/; max-age=31536000`;
  } catch {
    uid = uid || makeId();
  }
  return uid;
}

export function getTasteProfile(): LocalTasteProfile {
  const fallback: LocalTasteProfile = {
    recently_viewed_ids: [],
    fabric_scores: {},
    price_affinity: 'mid',
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(TASTE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      recently_viewed_ids: Array.isArray(parsed?.recently_viewed_ids)
        ? parsed.recently_viewed_ids.slice(0, 12)
        : [],
      fabric_scores:
        parsed?.fabric_scores && typeof parsed.fabric_scores === 'object'
          ? parsed.fabric_scores
          : {},
      color_scores:
        parsed?.color_scores && typeof parsed.color_scores === 'object'
          ? parsed.color_scores
          : undefined,
      price_affinity:
        parsed?.price_affinity === 'budget' || parsed?.price_affinity === 'premium'
          ? parsed.price_affinity
          : 'mid',
    };
  } catch {
    return fallback;
  }
}

export function updateTasteProfile(input: {
  productId?: string;
  material?: string;
  color?: string;
  price?: number;
  weight?: number;
}): LocalTasteProfile {
  const profile = getTasteProfile();
  if (typeof window === 'undefined') return profile;

  const weight = input.weight ?? 1;

  if (input.productId) {
    profile.recently_viewed_ids = [
      input.productId,
      ...profile.recently_viewed_ids.filter((id) => id !== input.productId),
    ].slice(0, 10);
  }

  if (input.material) {
    const mat = input.material.trim().toLowerCase();
    if (mat) {
      profile.fabric_scores[mat] = Number(((profile.fabric_scores[mat] || 0) + weight).toFixed(1));
    }
  }

  if (input.color) {
    const col = input.color.trim().toLowerCase();
    if (col) {
      profile.color_scores = profile.color_scores || {};
      profile.color_scores[col] = Number(((profile.color_scores[col] || 0) + weight).toFixed(1));
    }
  }

  if (typeof input.price === 'number' && input.price > 0) {
    profile.price_affinity =
      input.price < 2500 ? 'budget' : input.price >= 4800 ? 'premium' : 'mid';
  }

  // Keep taste payload strictly compact (< 1 KB)
  try {
    const topFabrics = Object.entries(profile.fabric_scores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    profile.fabric_scores = Object.fromEntries(topFabrics);
    if (profile.color_scores) {
      const topColors = Object.entries(profile.color_scores)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
      profile.color_scores = Object.fromEntries(topColors);
    }
    localStorage.setItem(TASTE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues silently
  }
  return profile;
}

function getContextMetadata(): {
  network_type?: string;
  utm_source?: string;
  utm_campaign?: string;
  top_fabric?: string;
  top_color?: string;
  price_affinity: 'budget' | 'mid' | 'premium';
} {
  const taste = getTasteProfile();
  const topFabric = Object.entries(taste.fabric_scores).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topColor = taste.color_scores
    ? Object.entries(taste.color_scores).sort((a, b) => b[1] - a[1])[0]?.[0]
    : undefined;

  let network_type: string | undefined;
  let utm_source: string | undefined;
  let utm_campaign: string | undefined;

  try {
    const nav = navigator as any;
    network_type = nav?.connection?.effectiveType || undefined;
    const params = new URLSearchParams(window.location.search);
    utm_source = params.get('utm_source')?.slice(0, 48) || undefined;
    utm_campaign = params.get('utm_campaign')?.slice(0, 64) || undefined;
  } catch {
    // Safe fallback
  }

  return {
    network_type,
    utm_source,
    utm_campaign,
    top_fabric: topFabric,
    top_color: topColor,
    price_affinity: taste.price_affinity,
  };
}

export function flushTelemetry(): void {
  if (typeof window === 'undefined' || eventQueue.length === 0) return;

  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const batch = eventQueue.splice(0, 25);
  const body = JSON.stringify({
    uid: getNazratUid(),
    context: getContextMetadata(),
    events: batch,
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(ENDPOINT, blob)) {
        if (eventQueue.length > 0) flushTelemetry();
        return;
      }
    }
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Silent telemetry never interrupts UX
  }
}

function enqueue(ev: TelemetryEventInput, immediate = false): void {
  if (typeof window === 'undefined') return;

  if (!lifecycleHooked) {
    lifecycleHooked = true;
    window.addEventListener('pagehide', flushTelemetry);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushTelemetry();
    });
  }

  eventQueue.push(ev);
  if (immediate || eventQueue.length >= 8) {
    flushTelemetry();
  } else if (!flushTimer) {
    flushTimer = setTimeout(flushTelemetry, 2500);
  }
}

export function logImageZoom(productId: string): void {
  enqueue({ event_type: 'image_zoom', product_id: productId });
}

export function logCartInteraction(
  type: 'cart_add' | 'cart_remove',
  productId: string,
  metadata?: Record<string, unknown>
): void {
  if (type === 'cart_add') {
    updateTasteProfile({
      productId,
      material: typeof metadata?.material === 'string' ? metadata.material : undefined,
      price: typeof metadata?.price === 'number' ? metadata.price : undefined,
      weight: 2,
    });
  }
  enqueue({ event_type: type, product_id: productId, metadata });
}

export function logCouponAttempt(code: string, valid: boolean): void {
  enqueue({
    event_type: 'coupon_attempt',
    metadata: { code: code.slice(0, 32).toUpperCase(), valid },
  });
}

export function logCheckoutStep(step: string, metadata?: Record<string, unknown>): void {
  enqueue({
    event_type: 'checkout_step',
    metadata: { step, ...(metadata || {}) },
  });
}

export function logSearchZeroResults(query: string, metadata?: Record<string, unknown>): void {
  enqueue({
    event_type: 'search_zero_results',
    metadata: { query: query.slice(0, 120), ...(metadata || {}) },
  });
}

/**
 * Passive PDP dwell time & scroll depth tracker.
 * Flushes once on visibilitychange(hidden) / pagehide via sendBeacon.
 */
export function initSilentTelemetry(): void {
  if (typeof window === 'undefined') return;
  getNazratUid();

  if (pdpTrackerCleanup) {
    pdpTrackerCleanup();
    pdpTrackerCleanup = null;
  }

  const pdpEl = document.querySelector<HTMLElement>('[data-pdp-product-id]');
  const productId = pdpEl?.dataset?.pdpProductId;
  if (!productId) return;

  updateTasteProfile({
    productId,
    material: pdpEl?.dataset?.pdpMaterial,
    price: Number(pdpEl?.dataset?.pdpPrice || 0) || undefined,
    weight: 1,
  });

  let activeMs = 0;
  let visibleSince = document.visibilityState === 'visible' ? performance.now() : 0;
  let maxScrollPct = 0;
  let flushedForView = false;

  const updateScroll = () => {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) {
      maxScrollPct = 100;
      return;
    }
    const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100)));
    if (pct > maxScrollPct) maxScrollPct = pct;
  };

  const commitVisibilityAndFlush = () => {
    if (document.visibilityState === 'hidden') {
      if (visibleSince > 0) {
        activeMs += performance.now() - visibleSince;
        visibleSince = 0;
      }
      if (!flushedForView && activeMs > 300) {
        flushedForView = true;
        enqueue({
          event_type: 'pdp_dwell',
          product_id: productId,
          metadata: { dwell_ms: Math.round(activeMs) },
        });
        enqueue({
          event_type: 'scroll_depth',
          product_id: productId,
          metadata: { max_scroll_pct: maxScrollPct },
        });
        flushTelemetry();
      }
    } else if (visibleSince === 0) {
      visibleSince = performance.now();
    }
  };

  const onPageHide = () => {
    if (visibleSince > 0) {
      activeMs += performance.now() - visibleSince;
      visibleSince = 0;
    }
    if (!flushedForView && activeMs > 300) {
      flushedForView = true;
      enqueue({
        event_type: 'pdp_dwell',
        product_id: productId,
        metadata: { dwell_ms: Math.round(activeMs) },
      });
      enqueue({
        event_type: 'scroll_depth',
        product_id: productId,
        metadata: { max_scroll_pct: maxScrollPct },
      });
      flushTelemetry();
    }
  };

  window.addEventListener('scroll', updateScroll, { passive: true });
  document.addEventListener('visibilitychange', commitVisibilityAndFlush);
  window.addEventListener('pagehide', onPageHide);

  pdpTrackerCleanup = () => {
    window.removeEventListener('scroll', updateScroll);
    document.removeEventListener('visibilitychange', commitVisibilityAndFlush);
    window.removeEventListener('pagehide', onPageHide);
    onPageHide();
  };
}
