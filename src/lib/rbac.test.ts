import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ADMIN_PAGE_RULES,
  PERMISSIONS,
  ROLES,
  ROLE_PERMISSIONS,
  can,
  canAny,
  isAdminPath,
  isRole,
  requiredPermissionsForAdminPath,
  type Permission,
} from "./rbac";

const WRITE_ACTIONS = /:(create|update|delete|manage|publish|upload|feature|export|download)$/;

describe("RBAC matrix", () => {
  it("covers exactly the six roles from the spec", () => {
    assert.deepEqual([...ROLES].sort(), [
      "CONCIERGE_SUPPORT",
      "DIRECTORY_LEASING_OFFICER",
      "HR_RECRUITER",
      "MARKETING_MANAGER",
      "SUPER_ADMIN",
      "VIEWER_AUDITOR",
    ]);
  });

  it("only grants permissions that exist, with no duplicates", () => {
    for (const role of ROLES) {
      const perms = ROLE_PERMISSIONS[role];
      assert.equal(new Set(perms).size, perms.length, `${role} has duplicate permissions`);
      for (const p of perms) assert.ok(PERMISSIONS.includes(p), `${role}: unknown ${p}`);
    }
  });

  it("SUPER_ADMIN holds every permission", () => {
    for (const p of PERMISSIONS) assert.ok(can("SUPER_ADMIN", p), p);
  });

  it("VIEWER_AUDITOR is strictly read-only", () => {
    for (const p of ROLE_PERMISSIONS.VIEWER_AUDITOR) {
      assert.doesNotMatch(p, WRITE_ACTIONS, `viewer must not hold ${p}`);
    }
    assert.ok(can("VIEWER_AUDITOR", "auditLog:read"));
    assert.ok(can("VIEWER_AUDITOR", "analytics:read"));
    assert.ok(!can("VIEWER_AUDITOR", "auditLog:export"));
    assert.ok(!can("VIEWER_AUDITOR", "application:read"));
  });

  it("only HR_RECRUITER and SUPER_ADMIN can open applicant résumés", () => {
    const allowed = ROLES.filter((r) => can(r, "application:download"));
    assert.deepEqual(allowed.sort(), ["HR_RECRUITER", "SUPER_ADMIN"]);
    const readers = ROLES.filter((r) => can(r, "application:read"));
    assert.deepEqual(readers.sort(), ["HR_RECRUITER", "SUPER_ADMIN"]);
  });

  it("only SUPER_ADMIN manages users, settings and exports audit logs", () => {
    const sensitive: Permission[] = [
      "user:read", "user:create", "user:update", "user:delete",
      "settings:read", "settings:update", "auditLog:export",
    ];
    for (const p of sensitive) {
      assert.deepEqual(ROLES.filter((r) => can(r, p)), ["SUPER_ADMIN"], p);
    }
  });

  it("MARKETING_MANAGER: full content CRUD but read-only on tenants", () => {
    for (const p of ["content:create", "content:update", "content:delete", "cinema:manage", "newsletter:manage"] as const) {
      assert.ok(can("MARKETING_MANAGER", p), p);
    }
    assert.ok(can("MARKETING_MANAGER", "directory:read"));
    assert.ok(can("MARKETING_MANAGER", "tenant:feature"));
    for (const p of ["tenant:create", "tenant:update", "tenant:delete", "logo:upload"] as const) {
      assert.ok(!can("MARKETING_MANAGER", p), p);
    }
  });

  it("DIRECTORY_LEASING_OFFICER: tenants, logos, buildings, leasing — not marketing or HR", () => {
    for (const p of ["tenant:create", "tenant:delete", "logo:upload", "building:manage", "leasingSpace:create", "leasingInquiry:update"] as const) {
      assert.ok(can("DIRECTORY_LEASING_OFFICER", p), p);
    }
    for (const p of ["content:create", "vacancy:create", "application:read", "inquiry:update"] as const) {
      assert.ok(!can("DIRECTORY_LEASING_OFFICER", p), p);
    }
  });

  it("CONCIERGE_SUPPORT answers inquiries but cannot edit the directory or CRM", () => {
    assert.ok(can("CONCIERGE_SUPPORT", "inquiry:update"));
    for (const p of ["tenant:update", "leasingInquiry:read", "content:update", "vacancy:read"] as const) {
      assert.ok(!can("CONCIERGE_SUPPORT", p), p);
    }
  });

  it("HR_RECRUITER is limited to careers", () => {
    assert.ok(can("HR_RECRUITER", "vacancy:delete"));
    assert.ok(can("HR_RECRUITER", "application:update"));
    for (const p of ["directory:read", "tenant:update", "content:update", "inquiry:read", "user:read"] as const) {
      assert.ok(!can("HR_RECRUITER", p), p);
    }
  });

  it("denies unknown / missing roles", () => {
    assert.equal(can(undefined, "dashboard:read"), false);
    assert.equal(can(null, "dashboard:read"), false);
    assert.equal(can("ROOT", "dashboard:read"), false);
    assert.equal(isRole("SUPER_ADMIN"), true);
    assert.equal(isRole("super_admin"), false);
    assert.equal(canAny("VIEWER_AUDITOR", ["user:read", "auditLog:read"]), true);
    assert.equal(canAny("VIEWER_AUDITOR", ["user:read", "tenant:delete"]), false);
  });
});

describe("admin route rules", () => {
  it("recognises admin paths precisely", () => {
    assert.equal(isAdminPath("/admin"), true);
    assert.equal(isAdminPath("/admin/tenants/abc"), true);
    assert.equal(isAdminPath("/administrator"), false);
    assert.equal(isAdminPath("/en/admin"), false);
  });

  it("maps pages to the permissions that guard them", () => {
    assert.deepEqual(requiredPermissionsForAdminPath("/admin"), ["dashboard:read"]);
    assert.deepEqual(requiredPermissionsForAdminPath("/admin/users/new"), ["user:read"]);
    assert.deepEqual(requiredPermissionsForAdminPath("/admin/audit-logs"), ["auditLog:read"]);
    assert.deepEqual(requiredPermissionsForAdminPath("/admin/careers/applications/9"), ["vacancy:read", "application:read"]);
    assert.equal(requiredPermissionsForAdminPath("/en/about"), null);
  });

  it("does not let a prefix match a sibling path (/admin/users vs /admin/usersx)", () => {
    assert.deepEqual(requiredPermissionsForAdminPath("/admin/usersx"), ["dashboard:read"]);
  });

  it("every rule references real permissions and the most specific rule comes first", () => {
    for (const rule of ADMIN_PAGE_RULES) for (const p of rule.anyOf) assert.ok(PERMISSIONS.includes(p), p);
    assert.equal(ADMIN_PAGE_RULES[ADMIN_PAGE_RULES.length - 1]?.prefix, "/admin");
  });

  it("each role can reach the pages of its own modules", () => {
    const can_ = (role: string, path: string) =>
      canAny(role, requiredPermissionsForAdminPath(path) ?? []);
    assert.ok(can_("HR_RECRUITER", "/admin/careers"));
    assert.ok(can_("DIRECTORY_LEASING_OFFICER", "/admin/tenants"));
    assert.ok(can_("DIRECTORY_LEASING_OFFICER", "/admin/inquiries")); // leasing CRM
    assert.ok(can_("CONCIERGE_SUPPORT", "/admin/inquiries"));
    assert.ok(can_("MARKETING_MANAGER", "/admin/happenings"));
    assert.ok(can_("VIEWER_AUDITOR", "/admin/audit-logs"));
    assert.ok(!can_("VIEWER_AUDITOR", "/admin/users"));
    assert.ok(!can_("HR_RECRUITER", "/admin/tenants"));
    assert.ok(!can_("MARKETING_MANAGER", "/admin/leasing"));
  });
});
