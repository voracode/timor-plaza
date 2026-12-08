import type { Metadata } from "next";
import { SecurityPanel } from "@/components/admin/security-panel";
import { Card, CardBody, PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ROLE_LABELS } from "@/lib/rbac";

export const metadata: Metadata = { title: "Account & security" };

export default async function AccountPage() {
  const user = await requirePagePermission("dashboard:read");

  return (
    <>
      <PageHeader title="Account & security" description="Your sign-in details. Role changes are made by a Super Admin." />
      <Card className="mb-6">
        <CardBody>
          <dl className="grid gap-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Name</dt>
              <dd className="mt-1 font-semibold">{user.name}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Email</dt>
              <dd className="mt-1 font-semibold">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Role</dt>
              <dd className="mt-1 font-semibold">{ROLE_LABELS[user.role]}</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
      <SecurityPanel twoFactorEnabled={user.twoFactorEnabled} />
    </>
  );
}
