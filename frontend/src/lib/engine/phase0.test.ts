import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../supabaseAdmin', () => ({
  getServerAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      insert: async () => ({ error: null }),
    }),
  }),
}));

import {
  DEFAULT_ENGINE_CONFIG,
  engineGuard,
  getHoldoutBucket,
  hashEmail,
  hashPhone,
  isInGlobalHoldout,
  normalizeBdPhone11,
} from './core';
import { generateSyntheticGrowthDataset } from './synthetic';
import { invalidateMemoryCache } from '../redisCache';

describe('Nazrat Growth Engine — Phase 0 Data Foundation', () => {
  beforeEach(() => {
    invalidateMemoryCache();
  });

  it('normalizes and hashes BD phone numbers consistently without storing raw PII', () => {
    expect(normalizeBdPhone11('+880 1712-345678')).toBe('01712345678');
    expect(normalizeBdPhone11('1712345678')).toBe('01712345678');

    const h1 = hashPhone('+8801712345678');
    const h2 = hashPhone('01712-345678');
    expect(h1).toBeTruthy();
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toContain('01712345678');

    const eh1 = hashEmail('  Customer@Nazrat.com ');
    const eh2 = hashEmail('customer@nazrat.com');
    expect(eh1).toBe(eh2);
    expect(eh1).toHaveLength(64);
  });

  it('buckets visitors deterministically into the global holdout (~10%)', () => {
    const id = 'anon_visitor_test_123';
    expect(getHoldoutBucket(id)).toBe(getHoldoutBucket(id));

    let holdoutCount = 0;
    const total = 2000;
    for (let i = 0; i < total; i++) {
      if (isInGlobalHoldout(`visitor_${i}`, 10)) holdoutCount++;
    }
    const pct = (holdoutCount / total) * 100;
    expect(pct).toBeGreaterThan(7.5);
    expect(pct).toBeLessThan(12.5);
  });

  it('enforces kill switches, holdout fallback, and 150ms latency budget via engineGuard', async () => {
    // 1. Respect holdout
    let holdoutId = '';
    for (let i = 0; i < 500; i++) {
      if (isInGlobalHoldout(`h_${i}`, 10)) {
        holdoutId = `h_${i}`;
        break;
      }
    }
    expect(holdoutId).toBeTruthy();

    const holdoutRes = await engineGuard({
      module: 'recommendations',
      subjectId: holdoutId,
      surface: 'home',
      run: async () => ({ data: ['personalized'] }),
      fallback: async () => ['best_seller_fallback'],
    });
    expect(holdoutRes.meta.inHoldout).toBe(true);
    expect(holdoutRes.meta.fallbackUsed).toBe(true);
    expect(holdoutRes.data).toEqual(['best_seller_fallback']);

    // 2. Kill switch disabled (bandits default false)
    const disabledRes = await engineGuard({
      module: 'bandits',
      subjectId: 'non_holdout_user',
      run: async () => ({ data: ['bandit_arm'] }),
      fallback: async () => ['default_order'],
    });
    expect(disabledRes.meta.fallbackUsed).toBe(true);
    expect(disabledRes.meta.fallbackReason).toBe('kill_switch_disabled');
    expect(disabledRes.data).toEqual(['default_order']);

    // 3. Timeout fallback
    let nonHoldoutId = '';
    for (let i = 0; i < 500; i++) {
      if (!isInGlobalHoldout(`nh_${i}`, DEFAULT_ENGINE_CONFIG.holdout_percentage)) {
        nonHoldoutId = `nh_${i}`;
        break;
      }
    }
    const slowRes = await engineGuard({
      module: 'recommendations',
      subjectId: nonHoldoutId,
      budgetMs: 25,
      run: async () => {
        await new Promise((r) => setTimeout(r, 80));
        return { data: ['late'] };
      },
      fallback: async () => ['fast_fallback'],
    });
    expect(slowRes.meta.fallbackUsed).toBe(true);
    expect(slowRes.meta.fallbackReason).toBe('timeout_25ms');
    expect(slowRes.data).toEqual(['fast_fallback']);
  });

  it('generates deterministic, PII-free synthetic Bangladesh boutique traffic', () => {
    const a = generateSyntheticGrowthDataset({ seed: 99, sessionsCount: 120 });
    const b = generateSyntheticGrowthDataset({ seed: 99, sessionsCount: 120 });
    expect(a.summary).toEqual(b.summary);
    expect(a.events.length).toBeGreaterThan(200);
    expect(a.identityLinks.length).toBeGreaterThan(0);

    for (const ev of a.events) {
      expect(JSON.stringify(ev)).not.toMatch(/01[3-9]\d{8}/);
      if (ev.phone_hash) expect(ev.phone_hash).toHaveLength(64);
    }
    for (const link of a.identityLinks) {
      expect(link.phone_hash).toHaveLength(64);
    }
  });
});
