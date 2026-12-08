import type { ReactNode } from "react";
import { AdminProviders } from "@/components/admin/providers";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { requirePagePermission } from "@/lib/auth-guards";
import { permissionsFor, ROLE_LABELS } from "@/lib/rbac";

/**
 * RBAC layer 2 for every admin page: a real session is required (anonymous → login), the
 * sidebar shows only what the role may open, and `AdminProviders` hands the permission list
 * to client components so they can hide buttons (the API still enforces every action).
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requirePagePermission("dashboard:read");
  const permissions = permissionsFor(user.role);

  return (
    <AdminProviders permissions={permissions}>
      <AdminShell user={{ name: user.name, email: user.email, roleLabel: ROLE_LABELS[user.role] }} permissions={permissions}>
        {children}
      </AdminShell>
    </AdminProviders>
  );
}
