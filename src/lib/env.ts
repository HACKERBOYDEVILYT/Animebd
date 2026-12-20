import { z } from "zod";

const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" ? def : v === "true" || v === "1"));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().default("http://localhost:3000"),
  AUTH_SECRET: z.string().min(16).default("dev-only-secret-change-me-please"),
  AUTH_TRUST_HOST: bool(true),

  DATABASE_URL: z
    .string()
    .default("postgresql://anibox:anibox@localhost:5432/anibox?schema=public"),
  REDIS_URL: z.string().default("redis://localhost:6379"),

  MEILISEARCH_HOST: z.string().default("http://localhost:7700"),
  MEILISEARCH_KEY: z.string().default(""),

  MOVIEBOX_MIRRORS: z
    .string()
    .default("https://h5-api.aoneroom.com,https://h5-api-test.aoneroom.com"),
  MOVIEBOX_API_PREFIX: z.string().default("/wefeed-h5api-bff"),
  MOVIEBOX_LANG: z.string().default("en"),
  MOVIEBOX_TIMEZONE: z.string().default("Asia/Dhaka"),
  MOVIEBOX_RATE_LIMIT: z.coerce.number().int().positive().default(8),
  MOVIEBOX_TOKEN_TTL: z.coerce.number().int().positive().default(60 * 60 * 24 * 7),
  // Optional: paste a token from a logged-in MovieBox session. Anonymous tokens
  // are rate-limited upstream and often answer `hasResource: false`.
  MOVIEBOX_TOKEN: z.string().optional().default(""),

  PROXY_SIGNING_SECRET: z.string().min(8).default("dev-proxy-signing-secret"),
  PROXY_MAX_REDIRECTS: z.coerce.number().int().min(0).max(10).default(3),

  SEED_ADMIN_EMAIL: z.string().email().default("admin@anibox.local"),
  SEED_ADMIN_PASSWORD: z.string().min(8).default("admin12345")
});

function parse() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}

export const env = parse();

export const isProd = env.NODE_ENV === "production";

export const mirrorSeeds = env.MOVIEBOX_MIRRORS.split(",")
  .map((m) => m.trim())
  .filter(Boolean);
