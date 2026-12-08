import "server-only";
import type { Role } from "@/generated/prisma/client";
import { getAuth } from "@/lib/auth";
import { isRole } from "@/lib/rbac";

/** The authenticated staff member, as seen by every guard. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  twoFactorEnabled: boolean;
}

/**
 * Resolve the signed-in user from request headers (no Next.js request APIs, so
 * it is usable from proxy.ts, route handlers, server actions and scripts).
 *
 * Returns null when there is no session, the account is suspended, or the
 * stored role is not a known role — all of those mean "not authenticated".
 */
export async function loadUser(headers: Headers): Promise<AuthUser | null> {
  const session = await getAuth().api.getSession({ headers });
  const user = session?.user;
  if (!user) return null;

  const role: unknown = (user as { role?: unknown }).role;
  const isActive = (user as { isActive?: unknown }).isActive;
  if (isActive === false || !isRole(role)) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    twoFactorEnabled: Boolean((user as { twoFactorEnabled?: unknown }).twoFactorEnabled),
  };
}
