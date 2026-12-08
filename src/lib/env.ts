import { z } from "zod";

/**
 * Environment access, split into small groups that are parsed lazily.
 *
 * Nothing is read at import time, so `next build`, `prisma generate` and unit
 * tests work on a machine that has no database, no secrets and no SMTP server.
 * Each group throws a readable error the first time it is *used* with a bad
 * configuration.
 */

/** Treat `FOO=""` (as written in .env.example) the same as "unset". */
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);
const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());

function parse<T extends z.ZodType>(schema: T, label: string): z.infer<T> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid ${label} configuration:\n${issues}`);
  }
  return parsed.data;
}

function memo<T>(fn: () => T): () => T {
  let cached: T | undefined;
  return () => (cached ??= fn());
}

// ─── Core (database + site) ──────────────────────────────────────────────────

const coreSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (v) => /^postgres(ql)?:\/\//.test(v),
      "DATABASE_URL must be a PostgreSQL connection string",
    ),
  NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.url().default("http://localhost:3000")),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type ServerEnv = z.infer<typeof coreSchema>;
export const getEnv = memo(() => parse(coreSchema, "environment"));

// ─── Auth ────────────────────────────────────────────────────────────────────

const authSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)"),
  BETTER_AUTH_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  /** Comma-separated extra origins allowed to call the API (e.g. a staging host). */
  TRUSTED_ORIGINS: optionalString(),
  /** Header that carries the real client IP behind a proxy (Cloudflare: cf-connecting-ip). */
  CLIENT_IP_HEADER: z.preprocess(emptyToUndefined, z.string().default("x-forwarded-for")),
  /** Secret for HMAC-signed file/unsubscribe links. Defaults to BETTER_AUTH_SECRET. */
  FILE_SIGNING_SECRET: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
  /** Shared secret for /api/cron/* (sent as `Authorization: Bearer <secret>`). */
  CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(16).optional()),
});

export const getAuthEnv = memo(() => parse(authSchema, "auth"));

export function getSigningSecret(): string {
  const env = getAuthEnv();
  return env.FILE_SIGNING_SECRET ?? env.BETTER_AUTH_SECRET;
}

// ─── Storage ─────────────────────────────────────────────────────────────────

const storageSchema = z
  .object({
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    STORAGE_LOCAL_DIR: z.preprocess(emptyToUndefined, z.string().default("./uploads")),
    S3_ENDPOINT: optionalString(),
    S3_REGION: z.preprocess(emptyToUndefined, z.string().default("auto")),
    S3_ACCESS_KEY_ID: optionalString(),
    S3_SECRET_ACCESS_KEY: optionalString(),
    S3_PUBLIC_BUCKET: optionalString(),
    S3_PRIVATE_BUCKET: optionalString(),
    /** Public base URL for the public bucket (CDN / R2 public domain). */
    S3_PUBLIC_BASE_URL: optionalString(),
  })
  .superRefine((v, ctx) => {
    if (v.STORAGE_DRIVER !== "s3") return;
    for (const key of [
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "S3_PUBLIC_BUCKET",
      "S3_PRIVATE_BUCKET",
    ] as const) {
      if (!v[key]) {
        ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when STORAGE_DRIVER=s3` });
      }
    }
  });

export const getStorageEnv = memo(() => parse(storageSchema, "storage"));

// ─── Notifications ───────────────────────────────────────────────────────────

const mailSchema = z.object({
  SMTP_HOST: optionalString(),
  SMTP_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(587)),
  SMTP_USER: optionalString(),
  SMTP_PASSWORD: optionalString(),
  MAIL_FROM: z.preprocess(emptyToUndefined, z.string().default("Timor Plaza <no-reply@timorplaza.com>")),
  HR_NOTIFY_EMAIL: z.preprocess(emptyToUndefined, z.string().default("hr@timorplaza.com")),
  TELEGRAM_BOT_TOKEN: optionalString(),
  TELEGRAM_CHAT_ID: optionalString(),
});

export const getMailEnv = memo(() => parse(mailSchema, "notification"));
