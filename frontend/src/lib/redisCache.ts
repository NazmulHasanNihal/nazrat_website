import { Redis } from "@upstash/redis";

// Initialize Redis client. It will be null if env vars are missing.
const redisUrl = import.meta.env.UPSTASH_REDIS_REST_URL;
const redisToken = import.meta.env.UPSTASH_REDIS_REST_TOKEN;

export const redis = redisUrl && redisToken ? new Redis({
  url: redisUrl,
  token: redisToken,
}) : null;

/**
 * Fast-timeout wrapper to prevent Redis network delays from degrading TTFB.
 */
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number = 1200): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Redis operation timed out after ${timeoutMs}ms`)), timeoutMs)
    )
  ]);
}

/**
 * Helper to fetch data from cache or execute a fallback function.
 * @param key The unique cache key
 * @param fetcher A function that returns the data from the database
 * @param expirationInSeconds How long to keep the data in cache (default 60s)
 * @returns The cached or freshly fetched data
 */
export async function getCachedData<T>(
  key: string,
  fetcher: () => Promise<T>,
  expirationInSeconds: number = 60
): Promise<T> {
  // If Redis is not configured, just bypass cache and fetch directly
  if (!redis) {
    return await fetcher();
  }

  try {
    const cached = await withTimeout(redis.get<T>(key), 1200);
    if (cached) {
      return cached;
    }

    // Cache miss: fetch data
    const data = await fetcher();
    
    // Store in cache if data exists (fire and forget with timeout)
    if (data !== null && data !== undefined) {
      withTimeout(redis.set(key, data, { ex: expirationInSeconds }), 1200).catch(() => {});
    }

    return data;
  } catch (error) {
    // On cache error/timeout, fallback to direct DB fetch to ensure fast uptime
    return await fetcher();
  }
}
