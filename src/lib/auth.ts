import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { auditMeta, writeAuditSafe } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getAuthEnv, getEnv } from "@/lib/env";

/**
 * Staff authentication (Better Auth).
 *
 *  - Email + password only. Public sign-up is DISABLED: staff accounts are
 *    created by a SUPER_ADMIN (or `npm run admin:create`).
 *  - Passwords hashed with Argon2id (OWASP parameters).
 *  - Optional TOTP two-factor auth + backup codes (/api/auth/two-factor/*).
 *  - HttpOnly, SameSite=Lax session cookie (Secure in production), 8 h lifetime.
 *  - Suspended users (`isActive = false`) can neither sign in nor keep a session.
 *  - Built-in rate limiting on sign-in and 2FA attempts.
 *  - Every login / failed login / logout lands in the immutable AuditLog.
 */

const ARGON2_OPTIONS = {
  memoryCost: 19_456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

function trustedOrigins(): string[] {
  const env = getAuthEnv();
  const origins = new Set<string>();
  for (const value of [getEnv().NEXT_PUBLIC_SITE_URL, env.BETTER_AUTH_URL, ...(env.TRUSTED_ORIGINS ?? "").split(",")]) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      /* ignore malformed entries */
    }
  }
  return [...origins];
}

function createAuth() {
  const env = getAuthEnv();
  const core = getEnv();
  const production = core.NODE_ENV === "production";
  const db = getDb();

  return betterAuth({
    appName: "Timor Plaza Admin",
    baseURL: env.BETTER_AUTH_URL ?? core.NEXT_PUBLIC_SITE_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: trustedOrigins(),
    database: prismaAdapter(db, { provider: "postgresql" }),

    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: false,
      password: {
        hash: (password) => hash(password, ARGON2_OPTIONS),
        verify: ({ hash: stored, password }) => verify(stored, password),
      },
    },

    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "VIEWER_AUDITOR", input: false },
        isActive: { type: "boolean", required: false, defaultValue: true, input: false },
        lastLoginAt: { type: "date", required: false, input: false },
      },
    },

    session: {
      expiresIn: 60 * 60 * 8,
      updateAge: 60 * 60,
      // No cookie cache: a role change or suspension takes effect on the next request.
    },

    advanced: {
      cookiePrefix: "tp",
      useSecureCookies: production,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: production },
      ipAddress: { ipAddressHeaders: [env.CLIENT_IP_HEADER] },
    },

    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/two-factor/verify-totp": { window: 60, max: 5 },
        "/two-factor/verify-backup-code": { window: 60, max: 5 },
        "/change-password": { window: 60, max: 5 },
      },
    },

    databaseHooks: {
      session: {
        create: {
          // Block suspended accounts from ever receiving a session.
          before: async (session) => {
            const user = await db.user.findUnique({
              where: { id: session.userId },
              select: { isActive: true },
            });
            if (!user?.isActive) {
              throw new APIError("FORBIDDEN", { message: "This account has been suspended" });
            }
          },
          after: async (session) => {
            await db.user.update({
              where: { id: session.userId },
              data: { lastLoginAt: new Date() },
            });
            await writeAuditSafe(db, {
              actorId: session.userId,
              action: "LOGIN",
              entityType: "Session",
              entityId: session.id,
              meta: { ipAddress: session.ipAddress ?? null, userAgent: session.userAgent ?? null },
            });
          },
        },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-out") return;
        const session = await getSessionFromCtx(ctx);
        if (!session) return;
        await writeAuditSafe(db, {
          actorId: session.user.id,
          action: "LOGOUT",
          entityType: "Session",
          entityId: session.session.id,
          meta: ctx.request ? auditMeta(ctx.request) : undefined,
        });
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        if (!(ctx.context.returned instanceof APIError)) return;
        const body = ctx.body as { email?: unknown } | undefined;
        await writeAuditSafe(db, {
          action: "LOGIN_FAILED",
          entityType: "Auth",
          after: { email: typeof body?.email === "string" ? body.email.slice(0, 254) : null },
          meta: ctx.request ? auditMeta(ctx.request) : undefined,
        });
      }),
    },

    // Must be the LAST plugin: lets Server Actions set/clear the session cookie.
    plugins: [twoFactor({ issuer: "Timor Plaza Admin" }), nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/** Lazily created so importing this module never needs secrets (e.g. during `next build`). */
export function getAuth(): Auth {
  return (instance ??= createAuth());
}
