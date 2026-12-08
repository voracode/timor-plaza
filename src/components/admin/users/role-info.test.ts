import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import { ROLE_DESCRIPTIONS, permissionSummary } from "./role-info";

describe("permissionSummary", () => {
  it("accounts for every permission of every role", () => {
    for (const role of ROLES) {
      const summary = permissionSummary(role);
      const counted = summary.groups.reduce((n, g) => n + g.actions.length, 0);
      assert.equal(counted, summary.total, role);
      assert.ok(ROLE_DESCRIPTIONS[role].length > 20, `${role} needs a description`);
    }
  });

  it("flags only the Super Admin as holding everything", () => {
    assert.equal(permissionSummary("SUPER_ADMIN").everything, true);
    assert.equal(permissionSummary("SUPER_ADMIN").total, PERMISSIONS.length);
    for (const role of ROLES.filter((r) => r !== "SUPER_ADMIN")) {
      assert.equal(permissionSummary(role).everything, false, role);
    }
  });

  it("groups read-only roles without write verbs", () => {
    const verbs = permissionSummary("VIEWER_AUDITOR").groups.flatMap((g) => g.actions);
    assert.deepEqual([...new Set(verbs)], ["view"]);
  });
});
