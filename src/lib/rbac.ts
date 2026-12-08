import type { Role } from "@/generated/prisma/client";

/**
 * Centralised role-based access control.
 *
 * One permission matrix, enforced at THREE layers (never trust a single one):
 *   1. `src/proxy.ts`            – gates /admin pages by route (`requiredPermissionForAdminPath`)
 *   2. Server Components/Actions – `requirePermission()` / `requirePagePermission()`
 *   3. API route handlers        – every /api/admin/** handler is wrapped in `adminRoute()`
 *
 * Permissions are `resource:action` strings so a handler states exactly what it needs.
 */

export const PERMISSIONS = [
  // dashboard & reporting
  "dashboard:read",
  "analytics:read",
  "report:read",
  // directory (tenants, logos, buildings)
  "directory:read",
  "tenant:create",
  "tenant:update",
  "tenant:delete",
  "tenant:feature",
  "logo:upload",
  "building:manage",
  // commercial leasing
  "leasingSpace:read",
  "leasingSpace:create",
  "leasingSpace:update",
  "leasingSpace:delete",
  "leasingInquiry:read",
  "leasingInquiry:update",
  // marketing content
  "content:read",
  "content:create",
  "content:update",
  "content:delete",
  "content:publish",
  "cinema:manage",
  "newsletter:read",
  "newsletter:export",
  "newsletter:manage",
  // careers / ATS
  "vacancy:read",
  "vacancy:create",
  "vacancy:update",
  "vacancy:delete",
  "application:read",
  "application:update",
  "application:download",
  // general contact inbox
  "inquiry:read",
  "inquiry:update",
  // administration
  "user:read",
  "user:create",
  "user:update",
  "user:delete",
  "auditLog:read",
  "auditLog:export",
  "settings:read",
  "settings:update",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  "SUPER_ADMIN",
  "MARKETING_MANAGER",
  "DIRECTORY_LEASING_OFFICER",
  "HR_RECRUITER",
  "CONCIERGE_SUPPORT",
  "VIEWER_AUDITOR",
] as const satisfies readonly Role[];

const MARKETING: readonly Permission[] = [
  "content:read",
  "content:create",
  "content:update",
  "content:delete",
  "content:publish",
  "cinema:manage",
  "newsletter:read",
  "newsletter:export",
  "newsletter:manage",
];

const LEASING: readonly Permission[] = [
  "leasingSpace:read",
  "leasingSpace:create",
  "leasingSpace:update",
  "leasingSpace:delete",
  "leasingInquiry:read",
  "leasingInquiry:update",
];

const CAREERS: readonly Permission[] = [
  "vacancy:read",
  "vacancy:create",
  "vacancy:update",
  "vacancy:delete",
  "application:read",
  "application:update",
  "application:download",
];

export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  /** Everything, including users, settings, audit logs. */
  SUPER_ADMIN: PERMISSIONS,

  /** Full CRUD on marketing content; read-only on tenants, may flag featured tenants. */
  MARKETING_MANAGER: ["dashboard:read", "directory:read", "tenant:feature", ...MARKETING],

  /** Full CRUD on tenants, logos, buildings/floors, leasing spaces & the leasing CRM. */
  DIRECTORY_LEASING_OFFICER: [
    "dashboard:read",
    "directory:read",
    "tenant:create",
    "tenant:update",
    "tenant:delete",
    "tenant:feature",
    "logo:upload",
    "building:manage",
    ...LEASING,
    "content:read",
  ],

  /** Vacancies and applicants (the only role besides SUPER_ADMIN that may see CVs). */
  HR_RECRUITER: ["dashboard:read", ...CAREERS],

  /** Answers general inquiries; read-only on directory and schedules. */
  CONCIERGE_SUPPORT: ["dashboard:read", "directory:read", "content:read", "inquiry:read", "inquiry:update"],

  /** Strictly read-only: analytics, reports, directory, audit logs. */
  VIEWER_AUDITOR: ["dashboard:read", "analytics:read", "report:read", "directory:read", "auditLog:read"],
};

const PERMISSION_SETS = {} as Record<Role, ReadonlySet<Permission>>;
for (const role of ROLES) PERMISSION_SETS[role] = new Set(ROLE_PERMISSIONS[role]);

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Does `role` hold `permission`? Unknown roles hold nothing. */
export function can(role: string | null | undefined, permission: Permission): boolean {
  return isRole(role) && PERMISSION_SETS[role].has(permission);
}

/** True if the role holds at least one of the permissions. */
export function canAny(role: string | null | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export function permissionsFor(role: string | null | undefined): readonly Permission[] {
  return isRole(role) ? ROLE_PERMISSIONS[role] : [];
}

/** Human labels for the admin UI. */
export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  MARKETING_MANAGER: "Marketing Manager",
  DIRECTORY_LEASING_OFFICER: "Directory & Leasing Officer",
  HR_RECRUITER: "HR Recruiter",
  CONCIERGE_SUPPORT: "Concierge Support",
  VIEWER_AUDITOR: "Viewer / Auditor",
};

// ─── Route → permission map (used by proxy.ts for /admin pages) ──────────────

interface RouteRule {
  /** Matches the path itself and everything below it. */
  prefix: string;
  /** Any ONE of these grants access. */
  anyOf: readonly Permission[];
}

/** Ordered most-specific first. `/admin` itself (dashboard) is the fallback. */
export const ADMIN_PAGE_RULES: readonly RouteRule[] = [
  { prefix: "/admin/users", anyOf: ["user:read"] },
  { prefix: "/admin/audit-logs", anyOf: ["auditLog:read"] },
  { prefix: "/admin/settings", anyOf: ["settings:read"] },
  { prefix: "/admin/tenants", anyOf: ["directory:read"] },
  { prefix: "/admin/happenings", anyOf: ["content:read"] },
  { prefix: "/admin/newsletter", anyOf: ["newsletter:read"] },
  { prefix: "/admin/leasing", anyOf: ["leasingSpace:read"] },
  { prefix: "/admin/inquiries", anyOf: ["inquiry:read", "leasingInquiry:read"] },
  { prefix: "/admin/careers", anyOf: ["vacancy:read", "application:read"] },
  { prefix: "/admin/analytics", anyOf: ["analytics:read"] },
  { prefix: "/admin", anyOf: ["dashboard:read"] },
];

/** Pages reachable without a session. */
export const ADMIN_PUBLIC_PATHS: readonly string[] = ["/admin/login"];

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isAdminPublicPath(pathname: string): boolean {
  return ADMIN_PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Permissions that grant access to this admin page (null = not an admin path). */
export function requiredPermissionsForAdminPath(pathname: string): readonly Permission[] | null {
  if (!isAdminPath(pathname)) return null;
  const rule = ADMIN_PAGE_RULES.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  return rule ? rule.anyOf : ["dashboard:read"];
}
