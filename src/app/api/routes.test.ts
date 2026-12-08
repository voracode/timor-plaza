import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

/**
 * Structural guard for RBAC layer 3. The proxy deliberately does not cover
 * /api (it would buffer and truncate large uploads), so every API handler must
 * enforce access itself. These tests fail the build if a new route forgets to.
 */

const API_DIR = path.join(process.cwd(), "src", "app", "api");

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? routeFiles(p) : e.name === "route.ts" ? [p] : [];
  });
}

const rel = (p: string) => path.relative(API_DIR, p).split(path.sep).join("/");
const HANDLER = /export\s+(?:const|async function|function)\s+(GET|POST|PUT|PATCH|DELETE)\b([^\n]*)/g;

const files = routeFiles(API_DIR);

/** Routes that are intentionally reachable without a staff session. Anything else must be an admin route. */
const PUBLIC_ROUTES = new Set([
  "auth/[...all]/route.ts", // Better Auth endpoints (own rate limits + origin checks)
  "careers/apply/route.ts",
  "contact/route.ts",
  "cron/archive-expired/route.ts", // guarded by CRON_SECRET
  "files/public/[...key]/route.ts",
  "health/route.ts",
  "inquiries/route.ts",
  "leasing-inquiry/route.ts",
  "newsletter/route.ts",
  "newsletter/unsubscribe/route.ts", // guarded by a signed token
  "search/route.ts",
]);

describe("API route access control", () => {
  it("finds the routes", () => {
    assert.ok(files.length > 40, `only found ${files.length} route files`);
  });

  it("every /api/admin handler is wrapped in adminRoute()", () => {
    const admin = files.filter((f) => rel(f).startsWith("admin/"));
    assert.ok(admin.length > 25);
    for (const file of admin) {
      const source = readFileSync(file, "utf8");
      const handlers = [...source.matchAll(HANDLER)];
      assert.ok(handlers.length > 0, `${rel(file)} exports no handler`);
      for (const [, method, rest] of handlers) {
        assert.match(
          rest ?? "",
          /=\s*adminRoute\b/,
          `${rel(file)}: ${method} is not defined with adminRoute() — it would be reachable without RBAC`,
        );
      }
    }
  });

  it("every /api/admin handler declares at least one permission", () => {
    for (const file of files.filter((f) => rel(f).startsWith("admin/"))) {
      const source = readFileSync(file, "utf8");
      for (const call of source.matchAll(/adminRoute(?:<[^>]*>)?\(\s*([^,]+),/g)) {
        const arg = call[1]!.trim();
        assert.ok(arg.startsWith('"') || arg.startsWith("[") || /^[A-Z_]+$/.test(arg), `${rel(file)}: unexpected permission argument ${arg}`);
      }
    }
  });

  it("the only non-admin routes are the reviewed public ones (plus /api/upload)", () => {
    const others = files.map(rel).filter((f) => !f.startsWith("admin/"));
    for (const f of others) {
      assert.ok(
        PUBLIC_ROUTES.has(f) || f === "upload/route.ts",
        `${f} is a new non-admin API route. Add it to PUBLIC_ROUTES only if it is meant to be public.`,
      );
    }
  });

  it("/api/upload is staff-only", () => {
    const source = readFileSync(path.join(API_DIR, "upload", "route.ts"), "utf8");
    assert.match(source, /export const POST = adminRoute\b/);
  });

  it("public mutating routes rate-limit and check the origin", () => {
    for (const f of ["contact", "inquiries", "leasing-inquiry", "newsletter", "careers/apply"]) {
      const file = path.join(API_DIR, ...f.split("/"), "route.ts");
      const source = readFileSync(file, "utf8");
      const viaFactory = /inquiryRoute\(/.test(source); // factory enforces both
      if (!viaFactory) {
        assert.match(source, /enforceRateLimit\(/, `${f} must rate limit`);
        assert.match(source, /assertSameOrigin\(/, `${f} must check the Origin header`);
      }
    }
  });

  it("the cron endpoint refuses requests without CRON_SECRET", () => {
    const source = readFileSync(path.join(API_DIR, "cron", "archive-expired", "route.ts"), "utf8");
    assert.match(source, /timingSafeEqual/);
    assert.match(source, /throw Errors\.unauthenticated/);
  });
});
