import "server-only";
import { getDb } from "@/lib/db";
import { getSigningSecret } from "@/lib/env";
import { signToken, verifyToken } from "@/lib/signed-token";

/** Subscribe (or silently re-activate). Never reveals whether the address was already known. */
export async function subscribe(input: { email: string; locale: string; hp?: string }): Promise<void> {
  if (input.hp) return;
  await getDb().newsletterSubscriber.upsert({
    where: { email: input.email },
    create: { email: input.email, locale: input.locale },
    update: { isActive: true, unsubscribedAt: null, locale: input.locale },
  });
}

/** One-click unsubscribe link target, signed so nobody can unsubscribe someone else. */
export function unsubscribeToken(email: string): string {
  return signToken(email, getSigningSecret());
}

/** Returns true if the token was valid (idempotent). */
export async function unsubscribeWithToken(token: string): Promise<boolean> {
  const email = verifyToken(token, getSigningSecret());
  if (!email) return false;
  await getDb().newsletterSubscriber.updateMany({
    where: { email, isActive: true },
    data: { isActive: false, unsubscribedAt: new Date() },
  });
  return true;
}
