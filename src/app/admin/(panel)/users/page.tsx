import type { Metadata } from "next";
import { AddStaffButton } from "@/components/admin/users/add-staff";
import { UsersTable } from "@/components/admin/users/users-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { Card, PageHeader, Pagination, listHref } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ROLE_LABELS, ROLES } from "@/lib/rbac";
import { userListQuerySchema } from "@/lib/validation/admin";
import { listUsers } from "@/server/admin/users";

export const metadata: Metadata = { title: "Users & roles" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("user:read");
  const sp = await searchParams;

  const parsed = userListQuerySchema.safeParse({ q: first(sp.q), role: first(sp.role), active: first(sp.active), page: first(sp.page) });
  const query = parsed.success ? parsed.data : userListQuerySchema.parse({});
  const result = await listUsers(query);

  const rows = result.items.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    twoFactorEnabled: u.twoFactorEnabled,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Staff accounts for the admin panel. Each person has one role that decides what they can see and change. Suspending or changing a role signs them out immediately."
        actions={<AddStaffButton />}
      />
      <Card>
        <FilterBar
          searchPlaceholder="Search name or e-mail"
          filters={[
            { name: "role", label: "Role", allLabel: "All roles", options: ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] })) },
            {
              name: "active",
              label: "Status",
              allLabel: "Any status",
              options: [
                { value: "true", label: "Active" },
                { value: "false", label: "Suspended" },
              ],
            },
          ]}
        />
        <UsersTable rows={rows} currentUserId={user.id} filtered={Boolean(query.q || query.role || query.active)} />
        <Pagination page={result.page} totalPages={result.totalPages} total={result.total} pageSize={result.pageSize} hrefFor={(page) => listHref("/admin/users", sp, { page })} />
      </Card>
    </>
  );
}
