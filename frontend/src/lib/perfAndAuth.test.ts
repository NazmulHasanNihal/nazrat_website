import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getCachedData, invalidateMemoryCache } from './redisCache';

describe('L1 SSR memory cache (redisCache)', () => {
  beforeEach(() => {
    invalidateMemoryCache();
  });

  it('serves repeated calls from L1 memory cache without calling fetcher twice', async () => {
    const fetcher = vi.fn().mockResolvedValue([{ id: 'clothing' }]);

    const first = await getCachedData('global:categories_full', fetcher, 300);
    const second = await getCachedData('global:categories_full', fetcher, 300);

    expect(first).toEqual([{ id: 'clothing' }]);
    expect(second).toEqual([{ id: 'clothing' }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('re-fetches after invalidateMemoryCache matches key prefix', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ title: 'A' })
      .mockResolvedValueOnce({ title: 'B' });

    const first = await getCachedData('seo:/', fetcher, 300);
    invalidateMemoryCache('seo:');
    const second = await getCachedData('seo:/', fetcher, 300);

    expect(first).toEqual({ title: 'A' });
    expect(second).toEqual({ title: 'B' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
