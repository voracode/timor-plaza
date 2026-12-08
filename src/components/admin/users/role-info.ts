import type { Role } from "@/generated/prisma/client";
import { PERMISSIONS, ROLE_PERMISSIONS, type Permission } from "@/lib/rbac";

/** One-line scope of each role, shown next to the role picker. */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  SUPER_ADMIN: "Owns the system: everything below plus staff accounts, site settings and the audit log. Keep this group small.",
  MARKETING_MANAGER: "Runs the marketing content: events, promos, news, cinema and the newsletter. Can flag featured tenants but not edit the directory.",
  DIRECTORY_LEASING_OFFICER: "Maintains the tenant directory, logos and buildings, and works the commercial leasing spaces and leads.",
  HR_RECRUITER: "Manages job vacancies and applicants. The only role besides Super Admin that can open and download CVs.",
  CONCIERGE_SUPPORT: "Answers the general contact inbox. Read-only on the directory and schedules.",
  VIEWER_AUDITOR: "Strictly read-only: analytics, reports, the directory and the audit log. Cannot change anything.",
};

const RESOURCE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  analytics: "Analytics",
  report: "Reports",
  directory: "Directory",
  tenant: "Tenants",
  logo: "Tenant logos",
  building: "Buildings & floors",
  leasingSpace: "Leasing spaces",
  leasingInquiry: "Leasing leads",
  content: "Events, promos & news",
  cinema: "Cinema",
  newsletter: "Newsletter",
  vacancy: "Vacancies",
  application: "Applications & CVs",
  inquiry: "Contact inbox",
  user: "Staff accounts",
  auditLog: "Audit log",
  settings: "Site settings",
};

const ACTION_LABELS: Record<string, string> = {
  read: "view",
  create: "create",
  update: "edit",
  delete: "delete",
  publish: "publish",
  feature: "feature",
  upload: "upload",
  manage: "manage",
  export: "export",
  download: "download",
};

export interface PermissionGroup {
  resource: string;
  label: string;
  /** Human verbs: "view", "edit", … */
  actions: string[];
}

export interface PermissionSummary {
  /** True when the role holds every permission that exists. */
  everything: boolean;
  total: number;
  groups: PermissionGroup[];
}

/** Group a role's `resource:action` permissions into "Tenants: view, create, edit" rows. */
export function permissionSummary(role: Role): PermissionSummary {
  const held: readonly Permission[] = ROLE_PERMISSIONS[role];
  const byResource = new Map<string, string[]>();
  for (const permission of held) {
    const [resource = "", action = ""] = permission.split(":");
    const list = byResource.get(resource) ?? [];
    list.push(ACTION_LABELS[action] ?? action);
    byResource.set(resource, list);
  }
  return {
    everything: held.length === PERMISSIONS.length,
    total: held.length,
    groups: [...byResource].map(([resource, actions]) => ({ resource, label: RESOURCE_LABELS[resource] ?? resource, actions })),
  };
}
