import { Redis } from "@upstash/redis";

const redisUrl = import.meta.env.UPSTASH_REDIS_REST_URL;
const redisToken = import.meta.env.UPSTASH_REDIS_REST_TOKEN;

export const redis = redisUrl && redisToken
  ? new Redis({
      url: redisUrl,
      token: redisToken,
    })
  : null;

interface MemoryEntry {
  value: unknown;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 300;
const memoryCache = new Map<string, MemoryEntry>();
let redisCooldownUntil = 0;

function readMemory<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeMemory<T>(key: string, value: T, ttlSeconds: number): void {
  if (value === null || value === undefined || ttlSeconds <= 0) return;
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

/**
 * Invalidate in-memory cached entries matching an exact key or prefix.
 */
export function invalidateMemoryCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Fast-timeout wrapper to prevent Redis network delays from degrading TTFB.
 */
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number = 600): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Redis operation timed out after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
}

/**
 * Fetch data from L1 in-memory cache -> L2 Upstash Redis -> direct DB fetcher.
 * Keeps warm SSR fast even without Upstash configured, and avoids hanging on slow Redis.
 */
export async function getCachedData<T>(
  key: string,
  fetcher: () => Promise<T>,
  expirationInSeconds: number = 60
): Promise<T> {
  const memHit = readMemory<T>(key);
  if (memHit !== null) {
    return memHit;
  }

  const canUseRedis = Boolean(redis) && Date.now() >= redisCooldownUntil;
  if (canUseRedis && redis) {
    try {
      const cached = await withTimeout(redis.get<T>(key), 600);
      if (cached !== null && cached !== undefined) {
        writeMemory(key, cached, Math.min(expirationInSeconds, 60));
        return cached;
      }
    } catch {
      // Back off Redis briefly on timeouts/network errors instead of stalling every request.
      redisCooldownUntil = Date.now() + 30_000;
    }
  }

  const data = await fetcher();
  if (data !== null && data !== undefined) {
    writeMemory(key, data, expirationInSeconds);
    if (canUseRedis && redis) {
      withTimeout(redis.set(key, data, { ex: expirationInSeconds }), 600).catch(() => {});
    }
  }

  return data;
}
