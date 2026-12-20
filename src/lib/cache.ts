import { redis } from "./redis";
import { createLogger } from "./logger";

const log = createLogger("cache");
const memory = new Map<string, { value: unknown; expires: number }>();

const MEMORY_LIMIT = 500;

function memGet<T>(key: string): T | undefined {
  const hit = memory.get(key);
  if (!hit) return undefined;
  if (hit.expires < Date.now()) {
    memory.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function memSet(key: string, value: unknown, ttlMs: number) {
  if (memory.size >= MEMORY_LIMIT) {
    const first = memory.keys().next().value;
    if (first) memory.delete(first);
  }
  memory.set(key, { value, expires: Date.now() + ttlMs });
}

/**
 * Read-through cache with two layers:
 *  1. in-process memory (microseconds, survives per-instance)
 *  2. Redis (shared across web + worker)
 * If Redis is down we degrade to memory only - the site keeps working.
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  const local = memGet<T>(key);
  if (local !== undefined) return local;

  try {
    const raw = await redis.get(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T;
      memSet(key, parsed, Math.min(ttlSeconds, 30) * 1000);
      return parsed;
    }
  } catch (err) {
    log.warn("redis read failed, using memory", { key, err: (err as Error).message });
  }

  const value = await loader();

  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    /* ignore */
  }
  memSet(key, value, Math.min(ttlSeconds, 30) * 1000);
  return value;
}

export async function invalidate(pattern: string) {
  for (const key of [...memory.keys()]) {
    if (key.startsWith(pattern.replace("*", ""))) memory.delete(key);
  }
  try {
    let cursor = "0";
    do {
      const [next, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 200);
      cursor = next;
      if (keys.length) await redis.del(...keys);
    } while (cursor !== "0");
  } catch (err) {
    log.warn("invalidate failed", { pattern, err: (err as Error).message });
  }
}
