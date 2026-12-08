import { adminRoute } from "@/lib/http/admin-route";
import { permissionsFor, ROLE_LABELS } from "@/lib/rbac";

/** Who am I and what may I do — drives the admin navigation and which buttons render. */
export const GET = adminRoute("dashboard:read", async ({ user }) => ({
  user: { id: user.id, name: user.name, email: user.email, role: user.role, roleLabel: ROLE_LABELS[user.role], twoFactorEnabled: user.twoFactorEnabled },
  permissions: permissionsFor(user.role),
}));
