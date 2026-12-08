import "server-only";
import { cache } from "react";
import { headers as nextHeaders } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { loadUser, type AuthUser } from "@/lib/auth-user";
import { Errors } from "@/lib/http/errors";
import { canAny, type Permission } from "@/lib/rbac";

export type { AuthUser };

type HeaderSource = Headers | Request;
const headersOf = (source: HeaderSource): Headers =>
  source instanceof Headers ? source : source.headers;

// ─── Layer 3: API route handlers & Server Actions ────────────────────────────

/** Throws 401 unless signed in. Pass the request/headers, or omit inside a Server Action. */
export async function requireUser(source?: HeaderSource): Promise<AuthUser> {
  const user = await loadUser(source ? headersOf(source) : await nextHeaders());
  if (!user) throw Errors.unauthenticated();
  return user;
}

/** Throws 401 (not signed in) or 403 (role lacks every one of `permission`). */
export async function requirePermission(
  permission: Permission | readonly Permission[],
  source?: HeaderSource,
): Promise<AuthUser> {
  const user = await requireUser(source);
  const needed = Array.isArray(permission) ? permission : [permission as Permission];
  if (!canAny(user.role, needed)) throw Errors.forbidden();
  return user;
}

// ─── Layer 2: Server Components (pages & layouts) ────────────────────────────

/** Per-request memoised lookup for pages/layouts that all need the user. */
export const getCurrentUser = cache(
  async (): Promise<AuthUser | null> => loadUser(await nextHeaders()),
);

/**
 * For admin pages: send anonymous visitors to the login page, hide pages the
 * role may not open behind a 404 (so the page's existence is not revealed).
 */
export async function requirePagePermission(
  permission: Permission | readonly Permission[],
): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  const needed = Array.isArray(permission) ? permission : [permission as Permission];
  if (!canAny(user.role, needed)) notFound();
  return user;
}
