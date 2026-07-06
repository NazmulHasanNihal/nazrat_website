import { Redis } from "@upstash/redis";

// Initialize Redis client. It will be null if env vars are missing.
const redisUrl = import.meta.env.UPSTASH_REDIS_REST_URL;
const redisToken = import.meta.env.UPSTASH_REDIS_REST_TOKEN;

export const redis = redisUrl && redisToken ? new Redis({
  url: redisUrl,
  token: redisToken,
}) : null;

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
    const cached = await redis.get<T>(key);
    if (cached) {
      return cached;
    }

    // Cache miss: fetch data
    const data = await fetcher();
    
    // Store in cache if data exists
    if (data !== null && data !== undefined) {
      await redis.set(key, data, { ex: expirationInSeconds });
    }

    return data;
  } catch (error) {
    console.error(`Redis cache error for key ${key}:`, error);
    // On cache error, fallback to direct DB fetch to ensure uptime
    return await fetcher();
  }
}
