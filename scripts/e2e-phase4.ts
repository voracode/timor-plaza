/**
 * End-to-end check of the ADMIN BACKOFFICE (Phase 4) over HTTP against a running production
 * server and its database:
 *
 *   npm run build && npx next start -p 3062       (BETTER_AUTH_URL / NEXT_PUBLIC_SITE_URL = that origin)
 *   BASE_URL=http://localhost:3062 npm run test:e2e:admin
 *
 * For every role it signs in for real and opens every admin page, asserting the RBAC matrix at the
 * proxy (403 for a role without access), the sidebar the role sees, the security headers, and that
 * anonymous visitors are sent to the login page. Development database only: it (re)creates
 * accounts named e2e-*@e2e.example.test and leaves everything else untouched.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";
import { ROLES, ROLE_LABELS, canAny, requiredPermissionsForAdminPath, type Permission } from "../src/lib/rbac";

const BASE = (process.env.BASE_URL ?? "http://localhost:3062").replace(/\/+$/, "");
const PASSWORD = "E2e-Test-Passw0rd!";
const DOMAIN = "e2e.example.test";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to run with NODE_ENV=production");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const failures: string[] = [];
let passed = 0;
let section = "";
const group = (name: string) => {
  section = name;
  console.log(`\n▶ ${name}`);
};
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    const d = detail === undefined ? "" : ` (${typeof detail === "string" ? detail : JSON.stringify(detail)})`.slice(0, 300);
    failures.push(`[${section}] ${name}${d}`);
    console.log(`  ✖ ${name}${d}`);
  }
}

class Client {
  private cookies = new Map<string, string>();
  constructor(private ip = `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.${randomBytes(1)[0]}`) {}

  async req(method: string, url: string, json?: unknown) {
    const headers: Record<string, string> = { "x-forwarded-for": this.ip, origin: BASE, "user-agent": "Mozilla/5.0 e2e" };
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    if (json !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${BASE}${url}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json), redirect: "manual" });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const [name, ...rest] = pair!.split("=");
      const value = rest.join("=");
      if (/max-age=0/i.test(line) || value === "") this.cookies.delete(name!);
      else this.cookies.set(name!, value);
    }
    return { status: res.status, headers: res.headers, text: await res.text() };
  }
  get = (url: string) => this.req("GET", url);
  signIn = (email: string, password = PASSWORD) => this.req("POST", "/api/auth/sign-in/email", { email, password });
}

const email = (role: Role) => `e2e-${role.toLowerCase().replace(/_/g, "-")}@${DOMAIN}`;

async function ensureUser(role: Role) {
  const address = email(role);
  const passwordHash = await hash(PASSWORD, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  let user = await prisma.user.findUnique({ where: { email: address } });
  if (!user) {
    const id = randomBytes(16).toString("hex");
    user = await prisma.user.create({ data: { id, name: `E2E ${ROLE_LABELS[role]}`, email: address, emailVerified: true, role, isActive: true } });
    await prisma.account.create({ data: { id: randomBytes(16).toString("hex"), accountId: id, providerId: "credential", userId: id, password: passwordHash } });
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { role, isActive: true, twoFactorEnabled: false } });
    const updated = await prisma.account.updateMany({ where: { userId: user.id, providerId: "credential" }, data: { password: passwordHash } });
    if (updated.count === 0) {
      await prisma.account.create({ data: { id: randomBytes(16).toString("hex"), accountId: user.id, providerId: "credential", userId: user.id, password: passwordHash } });
    }
  }
}

/** Every admin page a role might open (list pages and the "new" / tool pages under them). */
const PAGES = [
  "/admin",
  "/admin/account",
  "/admin/tenants",
  "/admin/tenants/new",
  "/admin/tenants/logos",
  "/admin/tenants/buildings",
  "/admin/happenings",
  "/admin/happenings/new",
  "/admin/happenings/cinema",
  "/admin/happenings/cinema/new",
  "/admin/newsletter",
  "/admin/leasing",
  "/admin/leasing/new",
  "/admin/inquiries",
  "/admin/careers",
  "/admin/careers/new",
  "/admin/careers/applicants",
  "/admin/users",
  "/admin/audit-logs",
  "/admin/settings",
];

/**
 * Pages with a stricter permission than their proxy prefix rule. The proxy answers 403 for a role
 * without the prefix permission; for these the page itself answers 404 (existence not revealed).
 */
const PAGE_PERMISSION: Record<string, Permission> = {
  "/admin/tenants/new": "tenant:create",
  "/admin/tenants/logos": "logo:upload",
  "/admin/happenings/new": "content:create",
  "/admin/happenings/cinema/new": "cinema:manage",
  "/admin/leasing/new": "leasingSpace:create",
  "/admin/careers/new": "vacancy:create",
};

/** Sidebar labels and the permission group each belongs to. */
const NAV_LABELS: { label: string; path: string }[] = [
  { label: "Tenants &amp; logos", path: "/admin/tenants" },
  { label: "Events, promos &amp; news", path: "/admin/happenings" },
  { label: "Newsletter", path: "/admin/newsletter" },
  { label: "Inquiries &amp; leads", path: "/admin/inquiries" },
  { label: "Vacancies &amp; applicants", path: "/admin/careers" },
  { label: "Users &amp; roles", path: "/admin/users" },
  { label: "Audit log", path: "/admin/audit-logs" },
  { label: "Settings", path: "/admin/settings" },
];

async function main() {
  const started = Date.now();
  console.log(`Admin E2E against ${BASE}`);

  group("Anonymous visitors");
  const anon = new Client();
  const login = await anon.get("/admin/login");
  check("/admin/login is public (200)", login.status === 200);
  check("login page is a standalone admin document", /<html lang="en"/.test(login.text) && login.text.includes("Sign in"));
  check("admin pages are never cached, indexed or framed", login.headers.get("cache-control") === "no-store" && /noindex/.test(login.headers.get("x-robots-tag") ?? "") && login.headers.get("x-frame-options") === "DENY");
  for (const path of ["/admin", "/admin/tenants", "/admin/users", "/admin/careers/applicants"]) {
    const r = await anon.get(path);
    const loc = r.headers.get("location") ?? "";
    check(`${path} → login`, r.status === 307 && loc.includes("/admin/login"), `${r.status} ${loc}`);
    if (path !== "/admin") check(`${path} remembers where to return`, loc.includes(`next=${encodeURIComponent(path)}`) || loc.includes(`next=${path.replaceAll("/", "%2F")}`), loc);
  }
  const bad = await anon.signIn(email("SUPER_ADMIN"), "definitely-wrong-password");
  check("wrong password is rejected", bad.status >= 400 && bad.status < 500, bad.status);

  for (const role of ROLES) await ensureUser(role);

  for (const role of ROLES) {
    group(`${ROLE_LABELS[role]}`);
    const c = new Client();
    const signIn = await c.signIn(email(role));
    check("signs in", signIn.status === 200, signIn.status);
    if (signIn.status !== 200) continue;

    let sidebar = "";
    for (const path of PAGES) {
      const needed = requiredPermissionsForAdminPath(path)!;
      const proxyAllowed = canAny(role, needed);
      const fine = PAGE_PERMISSION[path];
      const pageAllowed = proxyAllowed && (!fine || canAny(role, [fine]));
      const res = await c.get(path);
      if (pageAllowed) {
        const ok = res.status === 200 && !/Application error|Internal Server Error|digest/i.test(res.text.slice(0, 20_000));
        check(`${path} opens`, ok, res.status);
        if (path === "/admin") sidebar = res.text;
        check(`${path} has headers`, res.headers.get("cache-control") === "no-store" && res.headers.get("x-frame-options") === "DENY");
      } else if (!proxyAllowed) {
        check(`${path} is forbidden (403)`, res.status === 403, res.status);
      } else {
        check(`${path} is hidden (404) — role lacks ${fine}`, res.status === 404, res.status);
      }
    }

    for (const { label, path } of NAV_LABELS) {
      const shows = canAny(role, requiredPermissionsForAdminPath(path)!);
      check(`sidebar ${shows ? "shows" : "hides"} “${label.replace("&amp;", "&")}”`, sidebar.includes(label) === shows);
    }
    check("dashboard greets the user", sidebar.includes("Welcome back"));
    check("charts only for analytics roles", sidebar.includes("Inquiries by department") === canAny(role, ["analytics:read"]));

    const me = await c.get("/api/admin/me");
    check("session identifies the role", me.status === 200 && me.text.includes(`"role":"${role}"`));

    const out = await c.req("POST", "/api/auth/sign-out", {});
    check("signs out", out.status === 200);
    const after = await c.get("/admin");
    check("after sign-out the dashboard is closed again", after.status === 307);
  }

  console.log(`\n${failures.length === 0 ? "✅" : "❌"} ${passed} passed, ${failures.length} failed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Admin E2E crashed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Leave no usable staff accounts behind: the test users (even a Super Admin) have a known
    // password, so suspend them and drop their credentials. The next run re-arms them.
    await prisma.user.updateMany({ where: { email: { endsWith: `@${DOMAIN}` } }, data: { isActive: false } });
    await prisma.account.deleteMany({ where: { user: { email: { endsWith: `@${DOMAIN}` } }, providerId: "credential" } });
    await prisma.$disconnect();
  });
