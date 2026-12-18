export type GrowthEventName =
  | 'product_impression'
  | 'product_viewed'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'wishlist_add'
  | 'search'
  | 'search_result_click'
  | 'checkout_start'
  | 'order_placed'
  | 'order_delivered'
  | 'order_refused'
  | 'return_requested'
  | 'review_submitted';

export interface GrowthEventPayload {
  eventId?: string;
  eventName: GrowthEventName;
  productId?: string;
  queryText?: string;
  orderId?: string;
  phone?: string;
  email?: string;
  sampleRate?: number;
  properties?: Record<string, unknown>;
}

const ANON_KEY = 'nazrat_anon_id';
const SESSION_KEY = 'nazrat_session_id';
const CONSENT_KEY = 'nazrat-consent-v1';
const IMPRESSION_SAMPLE_RATE = 0.25;

let queue: Array<GrowthEventPayload & { trafficSource: string; deviceType: string; ts: number }> = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const seenImpressions = new Set<string>();
let lifecycleBound = false;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const hit = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.split('=')[1]) : null;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function getAnonymousId(): string {
  if (typeof window === 'undefined') return '';
  let id = readCookie(ANON_KEY) || localStorage.getItem(ANON_KEY) || '';
  if (!id) {
    id = makeUuid();
    try {
      localStorage.setItem(ANON_KEY, id);
      document.cookie = `${ANON_KEY}=${encodeURIComponent(id)}; SameSite=Lax; Path=/; max-age=31536000`;
    } catch {
      // Ignore storage failures
    }
  }
  return id;
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let sid = sessionStorage.getItem(SESSION_KEY) || '';
    if (!sid) {
      sid = makeUuid();
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return getAnonymousId();
  }
}

export function getTrafficSource(): string {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = (params.get('utm_source') || '').toLowerCase();
    const ref = (document.referrer || '').toLowerCase();
    if (utm.includes('ig') || utm.includes('instagram') || ref.includes('instagram.com') || ref.includes('l.instagram.com')) {
      return 'instagram';
    }
    if (utm.includes('fb') || utm.includes('facebook') || params.has('fbclid') || ref.includes('facebook.com') || ref.includes('fb.com')) {
      return 'facebook';
    }
    if (utm.includes('wa') || utm.includes('whatsapp') || ref.includes('whatsapp')) {
      return 'whatsapp';
    }
    if (utm) return utm.slice(0, 32);
    if (ref && !ref.includes(window.location.hostname)) return 'referral';
    return 'direct';
  } catch {
    return 'direct';
  }
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = readCookie('nazrat_consent') || localStorage.getItem(CONSENT_KEY);
    if (!raw) return true; // Personalization/first-party basic telemetry active until declined
    const parsed = JSON.parse(raw);
    return parsed?.a !== 0;
  } catch {
    return true;
  }
}

function getDeviceType(): string {
  if (typeof window === 'undefined') return 'mobile';
  return window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
}

export function flushEvents(): void {
  if (typeof window === 'undefined' || queue.length === 0) return;
  const batch = queue.splice(0, 30);
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const payload = JSON.stringify({
    anonymousId: getAnonymousId(),
    sessionId: getSessionId(),
    events: batch,
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/engine/events', blob)) {
        if (queue.length > 0) flushEvents();
        return;
      }
    }
    fetch('/api/engine/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telemetry must never disrupt UI
  }
}

export function trackEvent(event: GrowthEventPayload): void {
  if (typeof window === 'undefined') return;
  const isTransactional =
    event.eventName === 'checkout_start' ||
    event.eventName === 'order_placed' ||
    event.eventName === 'review_submitted';

  if (!isTransactional && !hasAnalyticsConsent()) return;

  if (!lifecycleBound) {
    lifecycleBound = true;
    window.addEventListener('pagehide', flushEvents);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushEvents();
    });
  }

  queue.push({
    ...event,
    eventId: event.eventId || makeUuid(),
    trafficSource: getTrafficSource(),
    deviceType: getDeviceType(),
    ts: Date.now(),
  });

  if (queue.length >= 10 || isTransactional) {
    flushEvents();
  } else if (!flushTimer) {
    flushTimer = setTimeout(flushEvents, 2000);
  }
}

function shouldSampleSession(sessionId: string): boolean {
  let hash = 0;
  for (let i = 0; i < sessionId.length; i++) {
    hash = (hash * 31 + sessionId.charCodeAt(i)) >>> 0;
  }
  return (hash % 100) < IMPRESSION_SAMPLE_RATE * 100;
}

export function initGrowthTracker(): void {
  if (typeof window === 'undefined') return;
  const anonId = getAnonymousId();
  const sessionId = getSessionId();
  if (!anonId) return;

  // Record product_viewed on PDP
  const pdpEl = document.querySelector<HTMLElement>('[data-pdp-product-id]');
  const pdpId = pdpEl?.dataset?.pdpProductId;
  if (pdpId) {
    trackEvent({
      eventName: 'product_viewed',
      productId: pdpId,
      properties: { path: window.location.pathname },
    });
  }

  // Sampled product impressions (25% of sessions)
  if (!hasAnalyticsConsent() || !shouldSampleSession(sessionId)) return;
  if (typeof IntersectionObserver === 'undefined') return;

  const cards = document.querySelectorAll<HTMLElement>('[data-track-product-id]');
  if (cards.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        const pid = el.dataset.trackProductId;
        if (!pid || seenImpressions.has(pid)) {
          observer.unobserve(el);
          continue;
        }
        seenImpressions.add(pid);
        observer.unobserve(el);
        trackEvent({
          eventName: 'product_impression',
          productId: pid,
          sampleRate: IMPRESSION_SAMPLE_RATE,
          properties: { surface: window.location.pathname },
        });
      }
    },
    { threshold: 0.5 }
  );

  cards.forEach((card) => {
    const pid = card.dataset.trackProductId;
    if (pid && !seenImpressions.has(pid)) observer.observe(card);
  });
}
