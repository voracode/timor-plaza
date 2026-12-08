/**
 * End-to-end smoke test for the Phase 2 backend, against a RUNNING server and
 * its real database:
 *
 *   npm run build && npx next start -p 3058      (in another terminal, with
 *   BETTER_AUTH_URL / NEXT_PUBLIC_SITE_URL set to http://localhost:3058)
 *   BASE_URL=http://localhost:3058 npm run test:e2e
 *
 * It signs in as every role and checks that what the server really does
 * matches the RBAC matrix, that uploads/validation/rate limits/audit behave,
 * and that public endpoints are safe. Development database only: it creates
 * (and mostly removes) records prefixed "E2E"; audit entries are immutable and stay.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { zipSync } from "fflate";
import { randomBytes } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";
import { PERMISSIONS, ROLES, canAny, type Permission } from "../src/lib/rbac";
import { signToken } from "../src/lib/signed-token";

const BASE = (process.env.BASE_URL ?? "http://localhost:3058").replace(/\/+$/, "");
const PASSWORD = "E2e-Test-Passw0rd!";
const DOMAIN = "e2e.example.test";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to run the E2E suite with NODE_ENV=production");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// ─── Tiny test harness ───────────────────────────────────────────────────────

const failures: string[] = [];
let passed = 0;
let section = "";

function group(name: string) {
  section = name;
  console.log(`\n▶ ${name}`);
}

function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failures.push(`[${section}] ${name}${detail !== undefined ? ` → ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
    console.log(`  ✖ ${name}${detail !== undefined ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  }
}

const eq = <T>(name: string, actual: T, expected: T) => check(name, actual === expected, `expected ${String(expected)}, got ${String(actual)}`);

// ─── HTTP client with a cookie jar ───────────────────────────────────────────

interface Res {
  status: number;
  headers: Headers;
  body: any;
  raw: Buffer;
}

class Client {
  private cookies = new Map<string, string>();
  constructor(
    public label: string,
    private ip = `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.${randomBytes(1)[0]}`,
  ) {}

  async req(
    method: string,
    url: string,
    opts: { json?: unknown; multipart?: { body: Buffer; headers: Record<string, string> }; headers?: Record<string, string>; origin?: string | null } = {},
  ): Promise<Res> {
    const headers: Record<string, string> = { "x-forwarded-for": this.ip, ...opts.headers };
    if (opts.origin !== null) headers.origin = opts.origin ?? BASE;
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");

    let body: BodyInit | undefined;
    if (opts.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.json);
    } else if (opts.multipart) {
      Object.assign(headers, opts.multipart.headers);
      body = new Uint8Array(opts.multipart.body);
    }

    const res = await fetch(`${BASE}${url}`, { method, headers, body, redirect: "manual" });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const [name, ...rest] = pair!.split("=");
      const value = rest.join("=");
      if (/max-age=0/i.test(line) || value === "") this.cookies.delete(name!);
      else this.cookies.set(name!, value);
    }
    const raw = Buffer.from(await res.arrayBuffer());
    let parsed: any = null;
    if ((res.headers.get("content-type") ?? "").includes("json")) {
      try {
        parsed = JSON.parse(raw.toString("utf8"));
      } catch {
        /* leave null */
      }
    }
    return { status: res.status, headers: res.headers, body: parsed, raw };
  }

  get = (url: string, o?: Parameters<Client["req"]>[2]) => this.req("GET", url, o);
  post = (url: string, json?: unknown, o: Parameters<Client["req"]>[2] = {}) => this.req("POST", url, { ...o, json });
  patch = (url: string, json: unknown, o: Parameters<Client["req"]>[2] = {}) => this.req("PATCH", url, { ...o, json });
  put = (url: string, json: unknown, o: Parameters<Client["req"]>[2] = {}) => this.req("PUT", url, { ...o, json });
  del = (url: string, o?: Parameters<Client["req"]>[2]) => this.req("DELETE", url, o);

  hasSession = () => [...this.cookies.keys()].some((k) => k.endsWith("session_token"));

  async signIn(email: string, password = PASSWORD): Promise<Res> {
    return this.post("/api/auth/sign-in/email", { email, password });
  }
}

async function multipart(fields: Record<string, string>, files: { name: string; filename: string; type: string; data: Uint8Array }[]) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (const f of files) fd.append(f.name, new Blob([new Uint8Array(f.data)], { type: f.type }), f.filename);
  const r = new Response(fd);
  const body = Buffer.from(await r.arrayBuffer());
  return { body, headers: { "content-type": r.headers.get("content-type")!, "content-length": String(body.length) } };
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");
const EVIL_SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
const GOOD_SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#039743"/></svg>');
const EXE = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(300, 7)]);

// ─── Users ───────────────────────────────────────────────────────────────────

const roleEmail = (role: Role) => `e2e-${role.toLowerCase().replace(/_/g, "-")}@${DOMAIN}`;

async function ensureUser(role: Role) {
  const email = roleEmail(role);
  const passwordHash = await hash(PASSWORD, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const id = randomBytes(16).toString("hex");
    user = await prisma.user.create({ data: { id, name: `E2E ${role}`, email, emailVerified: true, role, isActive: true } });
    await prisma.account.create({ data: { id: randomBytes(16).toString("hex"), accountId: id, providerId: "credential", userId: id, password: passwordHash } });
  } else {
    // Re-arm a reused account (a previous run may have changed it).
    await prisma.user.update({ where: { id: user.id }, data: { role, isActive: true, twoFactorEnabled: false } });
    const updated = await prisma.account.updateMany({ where: { userId: user.id, providerId: "credential" }, data: { password: passwordHash } });
    if (updated.count === 0) {
      await prisma.account.create({ data: { id: randomBytes(16).toString("hex"), accountId: user.id, providerId: "credential", userId: user.id, password: passwordHash } });
    }
  }
  return user.id;
}

// ─── The suite ───────────────────────────────────────────────────────────────

async function main() {
  const started = Date.now();
  console.log(`E2E against ${BASE}`);

  const anon = new Client("anonymous");
  const clients = {} as Record<Role, Client>;
  const ids = {} as Record<Role, string>;

  // ── 0. health + setup ───────────────────────────────────────────────────────
  group("Health");
  const health = await anon.get("/api/health");
  eq("GET /api/health → 200", health.status, 200);
  eq("health body", health.body?.status, "ok");

  for (const role of ROLES) {
    ids[role] = await ensureUser(role);
    clients[role] = new Client(role);
  }

  // ── 1. authentication ───────────────────────────────────────────────────────
  group("Authentication");
  eq("unauthenticated /api/admin/me → 401", (await anon.get("/api/admin/me")).status, 401);
  eq("unauthenticated /api/admin/tenants → 401", (await anon.get("/api/admin/tenants")).status, 401);

  const bad = new Client("bad-password");
  const wrong = await bad.signIn(roleEmail("SUPER_ADMIN"), "Wrong-Password-123");
  check("wrong password is rejected (4xx, no session)", wrong.status >= 400 && wrong.status < 500 && !bad.hasSession(), wrong.status);
  const unknown = await bad.signIn("nobody@e2e.example.test", "Whatever-Passw0rd");
  eq("unknown user gets the same status as a wrong password (no user enumeration)", unknown.status, wrong.status);

  const signup = await new Client("signup").post("/api/auth/sign-up/email", { email: "hacker@e2e.example.test", password: "Str0ng-Passw0rd!!", name: "Hacker" });
  check("public sign-up is disabled", signup.status >= 400, signup.status);
  eq("…and no account was created", await prisma.user.count({ where: { email: "hacker@e2e.example.test" } }), 0);

  for (const role of ROLES) {
    const r = await clients[role].signIn(roleEmail(role));
    check(`${role} can sign in`, r.status === 200 && clients[role].hasSession(), r.status);
  }
  const me = await clients.HR_RECRUITER.get("/api/admin/me");
  eq("/api/admin/me reports the role", me.body?.user?.role, "HR_RECRUITER");
  check("…and its permissions", Array.isArray(me.body?.permissions) && me.body.permissions.includes("application:download"));

  const adminPage = await anon.get("/admin/tenants");
  eq("proxy: anonymous /admin/tenants → 307", adminPage.status, 307);
  check("…to /admin/login", (adminPage.headers.get("location") ?? "").includes("/admin/login"), adminPage.headers.get("location"));
  eq("proxy: HR_RECRUITER on /admin/tenants → 403", (await clients.HR_RECRUITER.get("/admin/tenants")).status, 403);
  const superPage = await clients.SUPER_ADMIN.get("/admin/tenants");
  check("proxy: SUPER_ADMIN passes the gate and the page renders (Phase 4)", superPage.status === 200, superPage.status);
  check("proxy: admin responses are no-store + noindex", /no-store/.test(superPage.headers.get("cache-control") ?? "") && /noindex/.test(superPage.headers.get("x-robots-tag") ?? ""));

  // ── 2. CSRF / origin ────────────────────────────────────────────────────────
  group("CSRF / origin checks");
  const tenantBody = { name: "E2E Origin Probe", tenantType: "RETAIL" };
  eq("POST without Origin → 403", (await clients.DIRECTORY_LEASING_OFFICER.post("/api/admin/tenants", tenantBody, { origin: null })).status, 403);
  eq("POST with a foreign Origin → 403", (await clients.DIRECTORY_LEASING_OFFICER.post("/api/admin/tenants", tenantBody, { origin: "https://evil.example" })).status, 403);
  eq("…nothing was created", await prisma.tenant.count({ where: { name: "E2E Origin Probe" } }), 0);

  // ── 3. RBAC matrix, as the server really enforces it ────────────────────────
  group("RBAC matrix (every role × every module)");
  const endpoints: [string, Permission[]][] = [
    ["/api/admin/me", ["dashboard:read"]],
    ["/api/admin/analytics", ["dashboard:read"]],
    ["/api/admin/tenants", ["directory:read"]],
    ["/api/admin/buildings", ["directory:read"]],
    ["/api/admin/happenings", ["content:read"]],
    ["/api/admin/movies", ["content:read"]],
    ["/api/admin/leasing-spaces", ["leasingSpace:read"]],
    ["/api/admin/inquiries", ["inquiry:read", "leasingInquiry:read"]],
    ["/api/admin/vacancies", ["vacancy:read"]],
    ["/api/admin/applications", ["application:read"]],
    ["/api/admin/users", ["user:read"]],
    ["/api/admin/audit-logs", ["auditLog:read"]],
    ["/api/admin/audit-logs/export", ["auditLog:export"]],
    ["/api/admin/settings", ["settings:read"]],
    ["/api/admin/newsletter", ["newsletter:read"]],
    ["/api/admin/newsletter/export", ["newsletter:export"]],
  ];
  let matrixMismatches = 0;
  for (const role of ROLES) {
    for (const [url, perms] of endpoints) {
      const expected = canAny(role, perms) ? 200 : 403;
      const got = (await clients[role].get(url)).status;
      if (got !== expected) {
        matrixMismatches++;
        check(`${role} GET ${url}`, false, `expected ${expected}, got ${got}`);
      }
    }
  }
  check(`all ${ROLES.length * endpoints.length} role/endpoint combinations match the RBAC matrix`, matrixMismatches === 0, `${matrixMismatches} mismatches`);
  check("every permission is held by at least one role", PERMISSIONS.every((p) => ROLES.some((r) => canAny(r, [p]))));

  // ── 4. tenants, uploads, logos, audit ──────────────────────────────────────
  group("Tenants, uploads and logos");
  const dlo = clients.DIRECTORY_LEASING_OFFICER;
  const categories = (await dlo.get("/api/admin/categories?kind=RETAIL")).body as { id: string }[];
  const buildings = (await dlo.get("/api/admin/buildings")).body as { id: string; code: string; floors: { id: string }[] }[];
  const mall = buildings.find((b) => b.code === "TIMOR_PLAZA_MALL")!;
  const hotel = buildings.find((b) => b.code === "TIMOR_PLAZA_HOTEL")!;

  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  const create = await dlo.post("/api/admin/tenants", {
    name: "E2E Test Shop",
    tenantType: "RETAIL",
    categoryId: categories[0]!.id,
    buildingId: mall.id,
    floorId: mall.floors[0]!.id,
    phone: "+670 7000 0000",
    instagram: "@e2eshop",
    openingHoursJson: { mon: [{ open: "09:00", close: "21:00" }] },
  });
  eq("DLO creates a tenant → 201", create.status, 201);
  const tenantId: string = create.body?.id;
  eq("slug auto-generated from the name", create.body?.slug, "e2e-test-shop");
  eq("instagram handle normalised (no @)", create.body?.instagram, "e2eshop");

  eq("duplicate slug → 409", (await dlo.post("/api/admin/tenants", { name: "Other", slug: "e2e-test-shop", tenantType: "RETAIL" })).status, 409);
  eq("invalid body → 422 with field errors", (await dlo.post("/api/admin/tenants", { name: "", tenantType: "NOPE" })).status, 422);
  eq("bad opening hours → 422", (await dlo.post("/api/admin/tenants", { name: "X", tenantType: "RETAIL", openingHoursJson: { mon: [{ open: "25:00", close: "x" }] } })).status, 422);
  eq("javascript: URL in logoUrl → 422", (await dlo.patch(`/api/admin/tenants/${tenantId}`, { logoUrl: "javascript:alert(1)" })).status, 422);
  eq("floor from a different building → 422", (await dlo.patch(`/api/admin/tenants/${tenantId}`, { buildingId: hotel.id, floorId: mall.floors[0]!.id })).status, 422);
  eq("HR cannot create tenants → 403", (await clients.HR_RECRUITER.post("/api/admin/tenants", { name: "E2E HR", tenantType: "RETAIL" })).status, 403);
  eq("Marketing cannot create tenants → 403", (await clients.MARKETING_MANAGER.post("/api/admin/tenants", { name: "E2E MKT", tenantType: "RETAIL" })).status, 403);

  eq("Marketing may feature a tenant → 200", (await clients.MARKETING_MANAGER.patch(`/api/admin/tenants/${tenantId}`, { isFeatured: true })).status, 200);
  eq("Marketing may NOT edit other fields → 403", (await clients.MARKETING_MANAGER.patch(`/api/admin/tenants/${tenantId}`, { name: "Hacked" })).status, 403);
  eq("Marketing may NOT mix featured + other fields → 403", (await clients.MARKETING_MANAGER.patch(`/api/admin/tenants/${tenantId}`, { isFeatured: false, phone: "+670 7000 1111" })).status, 403);
  eq("Concierge cannot edit → 403", (await clients.CONCIERGE_SUPPORT.patch(`/api/admin/tenants/${tenantId}`, { isFeatured: false })).status, 403);
  eq("Viewer cannot edit → 403", (await clients.VIEWER_AUDITOR.patch(`/api/admin/tenants/${tenantId}`, { isFeatured: false })).status, 403);
  eq("name unchanged by the rejected edits", (await prisma.tenant.findUnique({ where: { id: tenantId } }))?.name, "E2E Test Shop");

  // uploads
  const up = async (client: Client, purpose: string, filename: string, type: string, data: Uint8Array) =>
    client.req("POST", "/api/upload", { multipart: await multipart({ purpose, label: "e2e" }, [{ name: "file", filename, type, data }]) });

  const goodUp = await up(dlo, "tenant-logo", "shop.png", "image/png", PNG);
  eq("valid PNG upload → 201", goodUp.status, 201);
  const logoUrl: string = goodUp.body?.url ?? "";
  check("upload returns a public URL", logoUrl.startsWith("/api/files/public/tenants/logos/"), logoUrl);
  const served = await anon.get(logoUrl);
  eq("anyone can fetch the public file → 200", served.status, 200);
  eq("served as image/png", served.headers.get("content-type"), "image/png");
  eq("nosniff header set", served.headers.get("x-content-type-options"), "nosniff");
  check("sandboxing CSP header set", /sandbox/.test(served.headers.get("content-security-policy") ?? ""));
  check("bytes served are identical to the upload", served.raw.equals(PNG));

  eq("PDF disguised as .png → 415", (await up(dlo, "tenant-logo", "evil.png", "image/png", PDF)).status, 415);
  eq("EXE disguised as .png → 415", (await up(dlo, "tenant-logo", "evil.png", "image/png", EXE)).status, 415);
  eq("SVG with script/onload → 415", (await up(dlo, "tenant-logo", "evil.svg", "image/svg+xml", EVIL_SVG)).status, 415);
  eq("clean SVG logo → 201", (await up(dlo, "tenant-logo", "ok.svg", "image/svg+xml", GOOD_SVG)).status, 201);
  eq("SVG is not allowed for posters → 415", (await up(clients.MARKETING_MANAGER, "event-poster", "p.svg", "image/svg+xml", GOOD_SVG)).status, 415);
  eq("Marketing may upload a poster → 201", (await up(clients.MARKETING_MANAGER, "event-poster", "p.png", "image/png", PNG)).status, 201);
  eq("Marketing may NOT upload a tenant logo → 403", (await up(clients.MARKETING_MANAGER, "tenant-logo", "l.png", "image/png", PNG)).status, 403);
  eq("HR cannot upload → 403", (await up(clients.HR_RECRUITER, "tenant-logo", "l.png", "image/png", PNG)).status, 403);
  eq("anonymous cannot upload → 401", (await up(anon, "tenant-logo", "l.png", "image/png", PNG)).status, 401);
  eq("unknown purpose → 422", (await up(dlo, "root-shell", "l.png", "image/png", PNG)).status, 422);
  eq("path traversal in the public file route → 404", (await anon.get("/api/files/public/..%2F..%2F.env")).status, 404);
  eq("a résumé path is never served publicly → 404", (await anon.get("/api/files/public/resumes/2026/x.pdf")).status, 404);

  const logoRes = await dlo.req("POST", `/api/admin/tenants/${tenantId}/logo`, { multipart: await multipart({}, [{ name: "file", filename: "logo.png", type: "image/png", data: PNG }]) });
  eq("direct tenant logo upload → 200", logoRes.status, 200);
  const firstLogo: string = logoRes.body?.logoUrl;
  const swap = await dlo.req("POST", `/api/admin/tenants/${tenantId}/logo`, { multipart: await multipart({}, [{ name: "file", filename: "logo2.svg", type: "image/svg+xml", data: GOOD_SVG }]) });
  eq("replacing the logo → 200", swap.status, 200);
  eq("old logo file is deleted when replaced", (await anon.get(firstLogo)).status, 404);
  eq("new logo is served", (await anon.get(swap.body?.logoUrl)).status, 200);

  const zip = Buffer.from(zipSync({ "e2e-test-shop.png": new Uint8Array(PNG), "unknown-brand.png": new Uint8Array(PNG), "__MACOSX/._x.png": new Uint8Array(PNG) }));
  const bulk = await dlo.req("POST", "/api/admin/tenants/logos/bulk", { multipart: await multipart({}, [{ name: "files", filename: "logos.zip", type: "application/zip", data: zip }]) });
  eq("bulk ZIP logo upload → 200", bulk.status, 200);
  eq("…matched 1 tenant by file name", bulk.body?.updated?.length, 1);
  check("…reported unmatched files instead of failing", (bulk.body?.skipped ?? []).some((s: any) => /unknown-brand/.test(s.file)), bulk.body?.skipped);
  eq("Marketing cannot bulk-upload → 403", (await clients.MARKETING_MANAGER.req("POST", "/api/admin/tenants/logos/bulk", { multipart: await multipart({}, [{ name: "files", filename: "l.zip", type: "application/zip", data: zip }]) })).status, 403);
  const notZip = await dlo.req("POST", "/api/admin/tenants/logos/bulk", { multipart: await multipart({}, [{ name: "files", filename: "fake.zip", type: "application/zip", data: Buffer.from("not a zip") }]) });
  eq("a fake .zip is rejected → 400", notZip.status, 400);

  const finalLogo = (await prisma.tenant.findUnique({ where: { id: tenantId } }))?.logoUrl ?? "";
  eq("DLO deletes the tenant → 200", (await dlo.del(`/api/admin/tenants/${tenantId}`)).status, 200);
  eq("…and its logo file is removed from storage", (await anon.get(finalLogo)).status, 404);
  eq("deleting again → 404", (await dlo.del(`/api/admin/tenants/${tenantId}`)).status, 404);

  group("Audit trail of the tenant lifecycle");
  const trail = await prisma.auditLog.findMany({ where: { entityType: "Tenant", entityId: tenantId }, orderBy: { createdAt: "asc" } });
  const actions = trail.map((t) => t.action);
  check("CREATE recorded", actions.includes("CREATE"), actions);
  check("UPDATE recorded (featured flag + logos)", actions.filter((a) => a === "UPDATE").length >= 3, actions);
  check("DELETE recorded", actions.includes("DELETE"), actions);
  check("every entry names its actor", trail.every((t) => t.actorId !== null));
  check("entries carry IP + user agent", trail.every((t) => t.ipAddress !== null && t.userAgent !== null));
  const featuredEntry = trail.find((t) => t.action === "UPDATE" && JSON.stringify(t.afterJson) === JSON.stringify({ isFeatured: true }));
  check("UPDATE stores only the fields that changed", !!featuredEntry, trail.map((t) => t.afterJson));
  const loginRows = await prisma.auditLog.count({ where: { action: "LOGIN", actorId: ids.SUPER_ADMIN } });
  check("logins are audited", loginRows >= 1, loginRows);
  const failedLogins = await prisma.auditLog.count({ where: { action: "LOGIN_FAILED" } });
  check("failed logins are audited", failedLogins >= 1, failedLogins);

  const apiTrail = await clients.SUPER_ADMIN.get(`/api/admin/audit-logs?entityType=Tenant&entityId=${tenantId}`);
  eq("audit API → 200", apiTrail.status, 200);
  check("audit API renders times in Asia/Dili", (apiTrail.body?.items ?? []).every((i: any) => /Asia\/Dili$/.test(i.createdAtDili)), apiTrail.body?.items?.[0]?.createdAtDili);
  const viewerTrail = await clients.VIEWER_AUDITOR.get("/api/admin/audit-logs");
  eq("Viewer/Auditor can read the audit log", viewerTrail.status, 200);
  const exp = await clients.SUPER_ADMIN.get("/api/admin/audit-logs/export?entityType=Tenant");
  eq("audit CSV export → 200", exp.status, 200);
  check("CSV has a BOM and Dili timestamps", exp.raw.toString("utf8").startsWith(String.fromCharCode(0xfeff) + "time_asia_dili") && /Asia\/Dili/.test(exp.raw.toString("utf8")));
  check("export is itself audited", (await prisma.auditLog.count({ where: { action: "EXPORT", entityType: "AuditLog" } })) >= 1);
  const tamper = await prisma.$executeRawUnsafe(`UPDATE "AuditLog" SET "entityType" = 'x' WHERE id = '${trail[0]!.id}'`).then(() => "allowed", () => "blocked");
  eq("the database refuses to alter an audit entry", tamper, "blocked");

  // ── 5. public forms ─────────────────────────────────────────────────────────
  group("Public inquiries");
  await prisma.inquiry.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  const visitor = new Client("visitor");
  const contact = await visitor.post("/api/contact", { fullName: "E2E Visitor", email: `contact@${DOMAIN}`, message: "What time does the Saturday Night Market start?", department: "GENERAL", locale: "tet" });
  eq("POST /api/contact → 201", contact.status, 201);
  const stored = await prisma.inquiry.findFirst({ where: { email: `contact@${DOMAIN}` } });
  check("…stored with type CONTACT and the locale", stored?.type === "CONTACT" && stored.locale === "tet" && stored.status === "NEW", stored);
  const invalid = await visitor.post("/api/contact", { fullName: "A", email: "nope", message: "short" });
  eq("invalid contact → 422", invalid.status, 422);
  check("…lists the offending fields", ["fullName", "email", "message"].every((f) => invalid.body?.error?.fields?.[f]), invalid.body);
  eq("honeypot filled → still 201 (bots cannot tell)", (await visitor.post("/api/contact", { fullName: "Bot Net", email: `bot@${DOMAIN}`, message: "Buy cheap pills now please", hp: "http://spam" })).status, 201);
  eq("…but nothing was stored", await prisma.inquiry.count({ where: { email: `bot@${DOMAIN}` } }), 0);
  eq("wrong content type → 415", (await visitor.req("POST", "/api/contact", { headers: { "content-type": "text/plain" } })).status, 415);
  eq("cross-origin POST → 403", (await visitor.post("/api/contact", { fullName: "X Y", email: `x@${DOMAIN}`, message: "Cross origin message here" }, { origin: "https://evil.example" })).status, 403);

  const lease = await visitor.post("/api/leasing-inquiry", { fullName: "E2E Tenant", email: `lease@${DOMAIN}`, phone: "+670 7773 8074", companyName: "E2E Pty", message: "We need around 120 sqm of office space.", budgetUsd: "2500.456" });
  eq("POST /api/leasing-inquiry → 201", lease.status, 201);
  const leaseRow = await prisma.inquiry.findFirst({ where: { email: `lease@${DOMAIN}` } });
  check("…budget stored in USD with 2 decimals, lead stage NEW", leaseRow?.budgetUsd?.toString() === "2500.46" && leaseRow.leadStage === "NEW", leaseRow);
  eq("leasing without phone/company → 422", (await visitor.post("/api/leasing-inquiry", { fullName: "No Phone", email: `np@${DOMAIN}`, message: "Interested in leasing please" })).status, 422);
  const generic = await visitor.post("/api/inquiries", { type: "HOTEL_GROUP", fullName: "E2E Group", email: `group@${DOMAIN}`, message: "A group of 30 guests in January." });
  eq("POST /api/inquiries (HOTEL_GROUP) → 201", generic.status, 201);
  eq("…routed to the HOTEL department", (await prisma.inquiry.findFirst({ where: { email: `group@${DOMAIN}` } }))?.department, "HOTEL");

  const flood = new Client("flooder"); // random IP per run: the server's limiter remembers earlier runs
  const codes: number[] = [];
  for (let i = 0; i < 7; i++) codes.push((await flood.post("/api/contact", { fullName: "Flood Er", email: `flood${i}@${DOMAIN}`, message: "Flooding the contact form now" })).status);
  check("rate limit: first 5 accepted", codes.slice(0, 5).every((c) => c === 201), codes);
  eq("rate limit: 6th request → 429", codes[5], 429);
  const limited = await flood.post("/api/contact", { fullName: "Flood Er", email: `flood9@${DOMAIN}`, message: "Flooding the contact form now" });
  check("429 carries Retry-After", Number(limited.headers.get("retry-after")) > 0, limited.headers.get("retry-after"));
  eq("another visitor is unaffected", (await new Client("other").post("/api/contact", { fullName: "Calm Visitor", email: `calm@${DOMAIN}`, message: "A perfectly normal message" })).status, 201);

  group("Inquiry inbox vs. leasing CRM separation");
  const conInbox = await clients.CONCIERGE_SUPPORT.get("/api/admin/inquiries?pageSize=100");
  const conTypes = new Set((conInbox.body?.items ?? []).map((i: any) => i.type));
  check("Concierge sees contact/booking/group enquiries", conTypes.has("CONTACT") && conTypes.has("HOTEL_GROUP"), [...conTypes]);
  check("Concierge never sees leasing leads", !conTypes.has("LEASING"), [...conTypes]);
  const dloInbox = await dlo.get("/api/admin/inquiries?pageSize=100");
  const dloTypes = new Set((dloInbox.body?.items ?? []).map((i: any) => i.type));
  check("Leasing officer sees only leasing leads", dloTypes.has("LEASING") && dloTypes.size === 1, [...dloTypes]);
  check("the client IP is never sent to staff screens", !JSON.stringify(conInbox.body).includes("ipAddress"));
  eq("Leasing officer cannot open a contact enquiry (hidden → 404)", (await dlo.get(`/api/admin/inquiries/${stored!.id}`)).status, 404);
  eq("Concierge cannot open a leasing lead (hidden → 404)", (await clients.CONCIERGE_SUPPORT.get(`/api/admin/inquiries/${leaseRow!.id}`)).status, 404);
  eq("Concierge answers a contact enquiry → 200", (await clients.CONCIERGE_SUPPORT.patch(`/api/admin/inquiries/${stored!.id}`, { status: "IN_PROGRESS", internalNotes: "Called back." })).status, 200);
  eq("lead stage on a non-leasing enquiry → 422", (await clients.CONCIERGE_SUPPORT.patch(`/api/admin/inquiries/${stored!.id}`, { leadStage: "SITE_VISIT" })).status, 422);
  const moved = await dlo.patch(`/api/admin/inquiries/${leaseRow!.id}`, { leadStage: "CLOSED_WON" });
  eq("Leasing officer moves a lead through the pipeline → 200", moved.status, 200);
  eq("closing a lead resolves the enquiry", moved.body?.status, "RESOLVED");
  eq("Viewer cannot edit enquiries → 403", (await clients.VIEWER_AUDITOR.patch(`/api/admin/inquiries/${stored!.id}`, { status: "SPAM" })).status, 403);
  check("pipeline change is audited as STATUS_CHANGE", (await prisma.auditLog.count({ where: { entityType: "Inquiry", entityId: leaseRow!.id, action: "STATUS_CHANGE" } })) >= 1);

  // ── 6. careers ──────────────────────────────────────────────────────────────
  group("Careers: applications and résumé protection");
  await prisma.jobApplication.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  const applicant = new Client("applicant");
  const apply = async (c: Client, fields: Record<string, string>, file?: { filename: string; type: string; data: Uint8Array }) =>
    c.req("POST", "/api/careers/apply", { multipart: await multipart(fields, file ? [{ name: "resume", ...file }] : []) });
  const base = { fullName: "E2E Applicant", email: `apply@${DOMAIN}`, phone: "+670 7000 1111", consent: "on", locale: "pt", vacancySlug: "centre-manager" };

  eq("apply with a PDF résumé → 201", (await apply(applicant, base, { filename: "cv.pdf", type: "application/pdf", data: PDF })).status, 201);
  eq("applying again for the same role → 409", (await apply(applicant, base, { filename: "cv.pdf", type: "application/pdf", data: PDF })).status, 409);
  eq("EXE as résumé → 415", (await apply(applicant, { ...base, email: `exe@${DOMAIN}` }, { filename: "cv.pdf", type: "application/pdf", data: EXE })).status, 415);
  eq("PNG renamed .pdf → 415", (await apply(applicant, { ...base, email: `png@${DOMAIN}` }, { filename: "cv.pdf", type: "application/pdf", data: PNG })).status, 415);
  eq("missing résumé → 422", (await apply(applicant, { ...base, email: `none@${DOMAIN}` })).status, 422);
  const applicant2 = new Client("applicant-2"); // separate IP: the careers budget is per client
  eq("missing consent → 422", (await apply(applicant2, { ...base, email: `nc@${DOMAIN}`, consent: "" }, { filename: "cv.pdf", type: "application/pdf", data: PDF })).status, 422);
  eq("unknown vacancy → 404", (await apply(applicant2, { ...base, email: `nv@${DOMAIN}`, vacancySlug: "no-such-job" }, { filename: "cv.pdf", type: "application/pdf", data: PDF })).status, 404);
  eq("general Talent Pool submission → 201", (await apply(applicant2, { ...base, email: `pool@${DOMAIN}`, vacancySlug: "", departmentInterest: "finance" }, { filename: "cv.pdf", type: "application/pdf", data: PDF })).status, 201);
  const spammer = new Client("apply-spammer");
  const spamCodes: number[] = [];
  for (let i = 0; i < 12; i++) spamCodes.push((await apply(spammer, { ...base, email: `spam${i}@${DOMAIN}` })).status);
  check("careers rate limit kicks in after 10 attempts per hour", spamCodes.slice(0, 10).every((c) => c === 422) && spamCodes[10] === 429, spamCodes);
  const row = await prisma.jobApplication.findFirst({ where: { email: `apply@${DOMAIN}` } });
  check("application stored with the applicant's locale and consent time", row?.locale === "pt" && !!row.consentGivenAt, row);
  check("résumé is stored under a random key in the PRIVATE bucket", /^resumes\/\d{4}\/[0-9a-f]{16}\.pdf$/.test(row?.resumeStorageKey ?? ""), row?.resumeStorageKey);
  check("talent pool entry has no vacancy", (await prisma.jobApplication.findFirst({ where: { email: `pool@${DOMAIN}` } }))?.vacancyId === null);

  const hr = clients.HR_RECRUITER;
  const list = await hr.get("/api/admin/applications?pageSize=100");
  eq("HR lists applications → 200", list.status, 200);
  check("…without exposing the storage key or IP", !JSON.stringify(list.body).includes("resumeStorageKey") && !JSON.stringify(list.body).includes("ipAddress"));
  eq("talent-pool filter works", (await hr.get("/api/admin/applications?pool=talent-pool&pageSize=100")).body?.items?.every((a: any) => a.vacancyId === null), true);

  const dl = await hr.get(`/api/admin/applications/${row!.id}/resume`);
  eq("HR downloads the résumé → 200", dl.status, 200);
  check("served as an attachment", /^attachment;/.test(dl.headers.get("content-disposition") ?? ""), dl.headers.get("content-disposition"));
  check("bytes identical to what was uploaded", dl.raw.equals(PDF));
  check("never cached", /no-store/.test(dl.headers.get("cache-control") ?? ""));
  for (const role of ["MARKETING_MANAGER", "DIRECTORY_LEASING_OFFICER", "CONCIERGE_SUPPORT", "VIEWER_AUDITOR"] as Role[]) {
    eq(`${role} cannot download résumés → 403`, (await clients[role].get(`/api/admin/applications/${row!.id}/resume`)).status, 403);
  }
  eq("anonymous cannot download résumés → 401", (await anon.get(`/api/admin/applications/${row!.id}/resume`)).status, 401);
  eq("SUPER_ADMIN can → 200", (await clients.SUPER_ADMIN.get(`/api/admin/applications/${row!.id}/resume`)).status, 200);
  const dlLogs = await prisma.auditLog.findMany({ where: { action: "DOWNLOAD", entityId: row!.id } });
  check("every download is audited with who/where", dlLogs.length >= 2 && dlLogs.every((l) => l.actorId && l.ipAddress), dlLogs.length);
  eq("the résumé key is not reachable through the public file route", (await anon.get(`/api/files/public/${row!.resumeStorageKey}`)).status, 404);

  eq("HR moves an applicant to INTERVIEW → 200", (await hr.patch(`/api/admin/applications/${row!.id}`, { status: "INTERVIEW", hrNotes: "Strong profile.", notifyApplicant: true })).status, 200);
  const afterUpdate = await prisma.jobApplication.findUnique({ where: { id: row!.id } });
  check("status + reviewer recorded", afterUpdate?.status === "INTERVIEW" && afterUpdate.reviewedById === ids.HR_RECRUITER);
  const statusAudit = await prisma.auditLog.findFirst({ where: { entityType: "JobApplication", entityId: row!.id, action: "STATUS_CHANGE" } });
  check("HR notes are kept out of the audit snapshot", !!statusAudit && !JSON.stringify(statusAudit.afterJson).includes("Strong profile"), statusAudit?.afterJson);

  // ── 7. search ───────────────────────────────────────────────────────────────
  group("Search");
  const searcher = new Client("searcher");
  const typo = await searcher.get("/api/search?q=burgr%20kng&limit=5");
  eq("GET /api/search → 200", typo.status, 200);
  const titles = Object.values(typo.body?.groups ?? {}).flat().map((h: any) => h.title);
  check("typo-tolerant: 'burgr kng' finds Burger King", titles.includes("Burger King"), titles);
  check("results are grouped", typo.body?.groups?.dining?.some?.((h: any) => h.slug === "burger-king"), typo.body?.groups);
  check("hits have a locale-less href", typo.body?.groups?.dining?.[0]?.href === "/stores/burger-king", typo.body?.groups?.dining?.[0]?.href);
  const corp = await searcher.get("/api/search?q=wartsila&types=corporate");
  check("diacritics: 'wartsila' finds Wärtsilä", (corp.body?.groups?.corporate ?? []).some((h: any) => h.title === "Wärtsilä"), corp.body?.groups);
  eq("type filter limits the groups", Object.keys(corp.body?.groups ?? {}).join(","), "corporate");
  const jobs = await searcher.get("/api/search?q=guest%20relations&types=jobs");
  check("finds vacancies", (jobs.body?.groups?.jobs ?? []).some((h: any) => /Guest Relations/.test(h.title)), jobs.body);
  const ev = await searcher.get("/api/search?q=saturday&types=events&locale=pt");
  const evTitle = ev.body?.groups?.events?.[0]?.title ?? "";
  check("finds events and localises the title", /Mercado Noturno/.test(evTitle), evTitle);
  const wildcard = await searcher.get("/api/search?q=%25%25&types=stores");
  check("LIKE wildcards are escaped (q='%%' matches nothing)", wildcard.status === 200 && wildcard.body?.total === 0, wildcard.body?.total);
  const injection = await searcher.get(`/api/search?q=${encodeURIComponent("'; DROP TABLE \"Tenant\"; --")}`);
  eq("SQL injection attempt is harmless → 200", injection.status, 200);
  check("…the table still exists", (await prisma.tenant.count()) > 50);
  eq("query too short → 422", (await searcher.get("/api/search?q=a")).status, 422);
  eq("limit above the cap → 422", (await searcher.get("/api/search?q=burger&limit=500")).status, 422);
  await new Promise((r) => setTimeout(r, 1000)); // search logging runs after the response
  check("searches are logged anonymously for the dashboard", (await prisma.searchLog.count({ where: { query: "burgr kng" } })) >= 1);

  // ── 8. scheduled housekeeping ───────────────────────────────────────────────
  group("Auto-archive of expired content");
  await prisma.eventPromo.deleteMany({ where: { slug: "e2e-expired-promo" } });
  await prisma.jobVacancy.deleteMany({ where: { slug: "e2e-expired-job" } });
  const dept = await prisma.category.findFirstOrThrow({ where: { kind: "JOB_DEPARTMENT" } });
  const expiredEvent = await prisma.eventPromo.create({ data: { slug: "e2e-expired-promo", type: "PROMO", titleEn: "E2E Zebra Spend Campaign 2024", status: "PUBLISHED", publishedAt: new Date(), expiresAt: new Date(Date.now() - 3_600_000) } });
  const expiredJob = await prisma.jobVacancy.create({ data: { slug: "e2e-expired-job", title: "E2E Zebra Wrangler", departmentId: dept.id, status: "OPEN", deadlineAt: new Date(Date.now() - 3_600_000) } });
  const hidden = await searcher.get("/api/search?q=zebra");
  eq("expired promo is already hidden from public search (before the job runs)", (hidden.body?.groups?.events ?? []).length, 0);
  eq("…and so is a vacancy past its deadline", (hidden.body?.groups?.jobs ?? []).length, 0);

  eq("cron without a token → 401", (await anon.post("/api/cron/archive-expired", undefined)).status, 401);
  eq("cron with a wrong token → 401", (await anon.req("POST", "/api/cron/archive-expired", { headers: { authorization: "Bearer wrong-wrong-wrong-wrong" } })).status, 401);
  const cron = await anon.req("POST", "/api/cron/archive-expired", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  eq("cron with the secret → 200", cron.status, 200);
  check("…archived the expired promo and closed the stale vacancy", cron.body?.eventsArchived >= 1 && cron.body?.vacanciesClosed >= 1, cron.body);
  eq("promo is ARCHIVED", (await prisma.eventPromo.findUnique({ where: { id: expiredEvent.id } }))?.status, "ARCHIVED");
  eq("vacancy is CLOSED", (await prisma.jobVacancy.findUnique({ where: { id: expiredJob.id } }))?.status, "CLOSED");
  const sys = await prisma.auditLog.findFirst({ where: { entityId: expiredEvent.id, action: "STATUS_CHANGE" } });
  check("recorded as a system action (no actor)", !!sys && sys.actorId === null, sys);

  // ── 9. newsletter ───────────────────────────────────────────────────────────
  group("Newsletter");
  await prisma.newsletterSubscriber.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  const nl = new Client("subscriber");
  eq("subscribe → 201", (await nl.post("/api/newsletter", { email: `News@${DOMAIN}`, locale: "id" })).status, 201);
  eq("subscribing again → 201 (no enumeration)", (await nl.post("/api/newsletter", { email: `news@${DOMAIN}`, locale: "id" })).status, 201);
  eq("address stored once, lower-cased", await prisma.newsletterSubscriber.count({ where: { email: `news@${DOMAIN}`, isActive: true } }), 1);
  eq("invalid address → 422", (await nl.post("/api/newsletter", { email: "bad" })).status, 422);
  const secret = process.env.FILE_SIGNING_SECRET ?? process.env.BETTER_AUTH_SECRET!;
  const token = signToken(`news@${DOMAIN}`, secret);
  eq("tampered unsubscribe token → 400", (await anon.get(`/api/newsletter/unsubscribe?token=${token.slice(0, -3)}AAA`)).status, 400);
  eq("valid unsubscribe link → 200", (await anon.get(`/api/newsletter/unsubscribe?token=${token}`)).status, 200);
  eq("subscriber is now inactive", (await prisma.newsletterSubscriber.findUnique({ where: { email: `news@${DOMAIN}` } }))?.isActive, false);
  eq("Marketing can list subscribers → 200", (await clients.MARKETING_MANAGER.get("/api/admin/newsletter")).status, 200);
  eq("HR cannot → 403", (await clients.HR_RECRUITER.get("/api/admin/newsletter")).status, 403);
  const nlExport = await clients.MARKETING_MANAGER.get("/api/admin/newsletter/export");
  check("CSV export works and is a download", nlExport.status === 200 && /attachment/.test(nlExport.headers.get("content-disposition") ?? ""));

  // ── 10. staff management ────────────────────────────────────────────────────
  group("User management");
  const sa = clients.SUPER_ADMIN;
  // A fresh account every run (accounts with audit history cannot be deleted; they are suspended at the end).
  const newEmail = `new-staff-${Date.now().toString(36)}@${DOMAIN}`;
  const createdUser = await sa.post("/api/admin/users", { name: "New Staff", email: newEmail, role: "CONCIERGE_SUPPORT" });
  eq("SUPER_ADMIN creates a user → 201", createdUser.status, 201);
  check("a strong temporary password is returned once", typeof createdUser.body?.temporaryPassword === "string" && createdUser.body.temporaryPassword.length >= 20);
  check("the response never contains a password hash", !JSON.stringify(createdUser.body).includes("argon2"));
  const firstLogin = await new Client("first-login").signIn(newEmail, createdUser.body?.temporaryPassword);
  eq("the generated temporary password works for sign-in", firstLogin.status, 200);
  eq("duplicate e-mail → 409", (await sa.post("/api/admin/users", { name: "Dup", email: newEmail, role: "VIEWER_AUDITOR" })).status, 409);
  eq("weak password → 422", (await sa.post("/api/admin/users", { name: "Weak", email: `weak@${DOMAIN}`, role: "VIEWER_AUDITOR", password: "password" })).status, 422);
  eq("non-super cannot create users → 403", (await clients.DIRECTORY_LEASING_OFFICER.post("/api/admin/users", { name: "X Y", email: `x2@${DOMAIN}`, role: "SUPER_ADMIN" })).status, 403);

  const target = (await prisma.user.findUniqueOrThrow({ where: { email: newEmail } }));
  const reset = await sa.post(`/api/admin/users/${target.id}/reset-password`);
  eq("reset password → 200", reset.status, 200);
  const staff = new Client("new-staff");
  const staffLogin = await staff.signIn(newEmail, reset.body?.temporaryPassword);
  eq("the new user signs in with the temporary password", staffLogin.status, 200);
  eq("…and gets Concierge permissions only", (await staff.get("/api/admin/users")).status, 403);
  eq("…but can use the inbox", (await staff.get("/api/admin/inquiries")).status, 200);

  eq("SUPER_ADMIN cannot suspend themself → 403", (await sa.patch(`/api/admin/users/${ids.SUPER_ADMIN}`, { isActive: false })).status, 403);
  eq("SUPER_ADMIN cannot change their own role → 403", (await sa.patch(`/api/admin/users/${ids.SUPER_ADMIN}`, { role: "VIEWER_AUDITOR" })).status, 403);
  eq("SUPER_ADMIN cannot delete themself → 403", (await sa.del(`/api/admin/users/${ids.SUPER_ADMIN}`)).status, 403);
  eq("suspend the new user → 200", (await sa.patch(`/api/admin/users/${target.id}`, { isActive: false })).status, 200);
  eq("a suspended user's live session stops working immediately → 401", (await staff.get("/api/admin/inquiries")).status, 401);
  const blocked = await new Client("blocked").signIn(newEmail, reset.body?.temporaryPassword);
  check("…and they cannot sign in again", blocked.status >= 400, blocked.status);
  eq("the user has no sessions left", await prisma.session.count({ where: { userId: target.id } }), 0);
  eq("a user with history cannot be deleted → 409 (suspend instead)", (await sa.del(`/api/admin/users/${target.id}`)).status, 409);
  const promoted = await sa.patch(`/api/admin/users/${target.id}`, { isActive: true, role: "VIEWER_AUDITOR" });
  check("re-activate and change role → 200", promoted.status === 200 && promoted.body?.role === "VIEWER_AUDITOR", promoted.body);
  eq("2FA reset endpoint works → 200", (await sa.post(`/api/admin/users/${target.id}/disable-2fa`)).status, 200);

  // ── 11. settings and dashboard ──────────────────────────────────────────────
  group("Settings and dashboard");
  const goodSetting = { emailEnabled: true, telegramEnabled: false, inquiryEmail: "inbox@example.test", hrEmail: "hr@timorplaza.com" };
  eq("SUPER_ADMIN updates notifications → 200", (await sa.put("/api/admin/settings/notifications", goodSetting)).status, 200);
  eq("invalid setting value → 422", (await sa.put("/api/admin/settings/notifications", { ...goodSetting, inquiryEmail: "not-an-email" })).status, 422);
  eq("unknown setting key → 404", (await sa.put("/api/admin/settings/secrets", {})).status, 404);
  eq("Leasing officer cannot read settings → 403", (await dlo.get("/api/admin/settings/notifications")).status, 403);
  eq("timezone setting is pinned to Asia/Dili", (await sa.put("/api/admin/settings/localization", { defaultLocale: "en", locales: ["en"], timeZone: "UTC", currency: "USD" })).status, 422);

  const saDash = (await sa.get("/api/admin/analytics")).body;
  check("SUPER_ADMIN sees every KPI", ["activeStores", "corporateTenants", "activePromos", "openVacancies", "unreadInquiries", "leasingPipelineUsd"].every((k) => saDash?.kpis?.[k] !== undefined), saDash?.kpis);
  check("…and the charts", !!saDash?.charts?.topSearches && !!saDash?.charts?.applicationsByDepartment);
  check("corporate tenant count matches the seed (44)", saDash?.kpis?.corporateTenants === 44, saDash?.kpis?.corporateTenants);
  check("pipeline value is a USD amount with 2 decimals", /^\d+\.\d{2}$/.test(saDash?.kpis?.leasingPipelineUsd ?? ""), saDash?.kpis?.leasingPipelineUsd);
  check("dashboard exposes the Asia/Dili clock", saDash?.timeZone === "Asia/Dili" && typeof saDash?.diliClock === "string");
  const hrDash = (await hr.get("/api/admin/analytics")).body;
  check("HR sees only the careers KPI, no charts", hrDash?.kpis?.openVacancies !== undefined && hrDash?.kpis?.activeStores === undefined && hrDash?.charts === undefined, hrDash?.kpis);
  const viewerDash = (await clients.VIEWER_AUDITOR.get("/api/admin/analytics")).body;
  check("Viewer sees all KPIs and charts (read-only)", viewerDash?.kpis?.openVacancies !== undefined && !!viewerDash?.charts);

  // ── 12. sign-in brute force ─────────────────────────────────────────────────
  group("Brute-force protection");
  const brute = new Client("brute");
  const attempts: number[] = [];
  for (let i = 0; i < 8; i++) attempts.push((await brute.signIn(roleEmail("SUPER_ADMIN"), `Wrong-${i}-Passw0rd`)).status);
  check("repeated bad sign-ins eventually return 429", attempts.includes(429), attempts);
  check("…and the correct password is also refused while limited", (await brute.signIn(roleEmail("SUPER_ADMIN"))).status === 429);

  // ── cleanup ────────────────────────────────────────────────────────────────
  group("Cleanup");
  const uploads = path.resolve(process.env.STORAGE_LOCAL_DIR ?? "./uploads");
  const apps = await prisma.jobApplication.findMany({ where: { email: { endsWith: `@${DOMAIN}` } }, select: { resumeStorageKey: true } });
  for (const a of apps) await rm(path.join(uploads, "private", a.resumeStorageKey), { force: true });
  await prisma.jobApplication.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  await prisma.inquiry.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  await prisma.newsletterSubscriber.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  await prisma.eventPromo.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await prisma.jobVacancy.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await prisma.user.updateMany({ where: { email: { startsWith: "new-staff-", endsWith: `@${DOMAIN}` } }, data: { isActive: false } });
  await prisma.session.deleteMany({ where: { user: { email: { endsWith: `@${DOMAIN}` } } } });
  await prisma.searchLog.deleteMany({ where: { query: { in: ["burgr kng", "wartsila", "guest relations", "saturday", "zebra", "%%", "burger"] } } });
  // Files from /api/upload calls that were never attached to a record (labelled "e2e").
  for (const dir of ["tenants/logos", "events/posters"]) {
    const folder = path.join(uploads, "public", dir);
    for (const name of await readdir(folder).catch(() => [] as string[])) {
      if (name.startsWith("e2e-")) await rm(path.join(folder, name), { force: true });
    }
  }
  console.log("  test records removed (audit entries are immutable and remain)");

  // ── summary ────────────────────────────────────────────────────────────────
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`\n${failures.length === 0 ? "✅" : "❌"} ${passed} passed, ${failures.length} failed in ${seconds}s`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("E2E crashed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Leave no usable staff accounts behind: the test users (even a Super Admin) have a known
    // password, so suspend them and drop their credentials. The next run re-arms them.
    await prisma.user.updateMany({ where: { email: { endsWith: `@${DOMAIN}` } }, data: { isActive: false } });
    await prisma.account.deleteMany({ where: { user: { email: { endsWith: `@${DOMAIN}` } }, providerId: "credential" } });
    await prisma.$disconnect();
  });
