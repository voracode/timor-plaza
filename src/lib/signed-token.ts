import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Tamper-proof tokens for links that must work without a login, e.g. the
 * newsletter "unsubscribe" link. Format: `<base64url(payload)>.<expiryMs>.<signature>`
 * (`expiryMs` = 0 means "never expires").
 */

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

function sign(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function signToken(payload: string, secret: string, ttlMs?: number, now = Date.now()): string {
  const body = `${b64(payload)}.${ttlMs ? now + ttlMs : 0}`;
  return `${body}.${sign(secret, body)}`;
}

/** Returns the payload if the token is authentic and not expired, otherwise null. */
export function verifyToken(token: string, secret: string, now = Date.now()): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [payload, expiry, signature] = parts as [string, string, string];

  const expected = sign(secret, `${payload}.${expiry}`);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const exp = Number(expiry);
  if (!Number.isFinite(exp) || (exp !== 0 && exp < now)) return null;

  try {
    return unb64(payload);
  } catch {
    return null;
  }
}
