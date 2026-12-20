import { redis } from "./redis";
import { createLogger } from "./logger";

const log = createLogger("ratelimit");

export type Limiter = {
  acquire: () => Promise<void>;
};

/**
 * Token bucket, one bucket per key (host or user).
 * Used to stay polite towards the upstream API: never burst it.
 */
export function tokenBucket(key: string, perSecond: number, burst = perSecond): Limiter {
  const redisKey = `rl:${key}`;

  return {
    async acquire() {
      const now = Date.now();
      const refill = perSecond / 1000;
      try {
        const raw = await redis.get(redisKey);
        let tokens = burst;
        let last = now;
        if (raw) {
          const parsed = JSON.parse(raw) as { t: number; l: number };
          tokens = Math.min(burst, parsed.t + (now - parsed.l) * refill);
          last = now;
        }
        if (tokens < 1) {
          const waitMs = Math.ceil((1 - tokens) / refill);
          await new Promise((r) => setTimeout(r, Math.min(waitMs, 2000)));
          tokens = 1;
        }
        await redis.set(
          redisKey,
          JSON.stringify({ t: tokens - 1, l: last }),
          "PX",
          60_000
        );
      } catch (err) {
        log.warn("rate limiter degraded to pass-through", {
          key,
          err: (err as Error).message
        });
      }
    }
  };
}
