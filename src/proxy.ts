import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { loadUser } from "@/lib/auth-user";
import { routing } from "@/i18n/routing";
import {
  canAny,
  isAdminPath,
  isAdminPublicPath,
  requiredPermissionsForAdminPath,
} from "@/lib/rbac";

/**
 * Next.js 16 `proxy.ts` (formerly middleware). Runs on the Node.js runtime.
 *
 *  - /admin/**  → RBAC layer 1: real session check + per-route permission.
 *  - /api/**    → deliberately NOT matched. Proxy buffers request bodies (10 MB
 *                 default, silently truncated above that), which would corrupt
 *                 résumé/logo uploads. API handlers enforce RBAC themselves
 *                 (`adminRoute()`), see src/lib/http/admin-route.ts.
 *  - everything else → next-intl locale routing.
 *
 * This is only the first of three checks; pages, server actions and API
 * handlers re-verify authentication and permissions on their own.
 */

const intl = createIntlMiddleware(routing);

/** Headers for every admin response: never cached, never indexed, never framed. */
function hardened(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}

function redirectToLogin(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/admin") url.searchParams.set("next", next);
  return hardened(NextResponse.redirect(url));
}

async function adminGate(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // The login page (and its assets) must stay reachable without a session.
  if (isAdminPublicPath(pathname)) return hardened(NextResponse.next());

  // Cheap pre-check: no session cookie at all → login, no database round trip.
  const hasSessionCookie = request.cookies.getAll().some((c) => c.name.endsWith("session_token"));
  if (!hasSessionCookie) return redirectToLogin(request);

  const user = await loadUser(request.headers);
  if (!user) return redirectToLogin(request);

  const needed = requiredPermissionsForAdminPath(pathname) ?? ["dashboard:read"];
  if (!canAny(user.role, needed)) {
    return hardened(
      new NextResponse("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } }),
    );
  }

  return hardened(NextResponse.next());
}

export default async function proxy(request: NextRequest) {
  if (isAdminPath(request.nextUrl.pathname)) return adminGate(request);
  return intl(request);
}

export const config = {
  // Skip API routes, Next internals and anything with a file extension.
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
