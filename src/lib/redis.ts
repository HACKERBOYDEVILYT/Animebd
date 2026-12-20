import IORedis, { type Redis } from "ioredis";
import { env } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __redis: Redis | undefined;
}

function create(): Redis {
  const client = new IORedis(env.REDIS_URL, {
    // The shared client is used for cache/rate-limit lookups, so it must fail
    // fast instead of blocking a request. BullMQ gets its own connections.
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 2_000,
    retryStrategy: (times) => (times > 5 ? null : Math.min(times * 200, 2_000))
  });
  client.on("error", (err) => {
    // Never crash the app because of a cache hiccup.
    console.error("[redis]", err.message);
  });
  return client;
}

export const redis: Redis = global.__redis ?? create();

if (process.env.NODE_ENV !== "production") {
  global.__redis = redis;
}

/** BullMQ needs its own connection options object. */
export function bullConnection() {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    username: url.username || undefined,
    db: url.pathname && url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    maxRetriesPerRequest: null as null
  };
}
