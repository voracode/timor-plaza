import { Briefcase, Building2, Film, Inbox, LayoutDashboard, Mail, Megaphone, ScrollText, Settings, Store, Users, type LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/rbac";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown when the role holds ANY of these (mirrors ADMIN_PAGE_RULES in lib/rbac.ts). */
  anyOf: readonly Permission[];
  /** Also active for these path prefixes. */
  also?: readonly string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const ADMIN_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, anyOf: ["dashboard:read"] }],
  },
  {
    label: "Directory",
    items: [{ href: "/admin/tenants", label: "Tenants & logos", icon: Store, anyOf: ["directory:read"] }],
  },
  {
    label: "Marketing",
    items: [
      { href: "/admin/happenings", label: "Events, promos & news", icon: Megaphone, anyOf: ["content:read"], also: [] },
      { href: "/admin/happenings/cinema", label: "Cinema", icon: Film, anyOf: ["content:read"] },
      { href: "/admin/newsletter", label: "Newsletter", icon: Mail, anyOf: ["newsletter:read"] },
    ],
  },
  {
    label: "Leasing",
    items: [
      { href: "/admin/leasing", label: "Spaces", icon: Building2, anyOf: ["leasingSpace:read"] },
      { href: "/admin/inquiries", label: "Inquiries & leads", icon: Inbox, anyOf: ["inquiry:read", "leasingInquiry:read"] },
    ],
  },
  {
    label: "Careers",
    items: [{ href: "/admin/careers", label: "Vacancies & applicants", icon: Briefcase, anyOf: ["vacancy:read", "application:read"] }],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/users", label: "Users & roles", icon: Users, anyOf: ["user:read"] },
      { href: "/admin/audit-logs", label: "Audit log", icon: ScrollText, anyOf: ["auditLog:read"] },
      { href: "/admin/settings", label: "Settings", icon: Settings, anyOf: ["settings:read"] },
    ],
  },
];

/** Longest matching href wins, so "/admin/happenings/cinema" does not also light up "/admin/happenings". */
export function activeHref(pathname: string, hrefs: string[]): string | null {
  const matches = hrefs.filter((h) => (h === "/admin" ? pathname === "/admin" : pathname === h || pathname.startsWith(`${h}/`)));
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}
