import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteTenantButton } from "@/components/admin/tenants/delete-tenant-button";
import { loadPlacementOptions, toFormData } from "@/components/admin/tenants/queries";
import { TenantForm } from "@/components/admin/tenants/tenant-form";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { ApiError } from "@/lib/http/errors";
import { requirePagePermission } from "@/lib/auth-guards";
import { idSchema } from "@/lib/validation/common";
import { getTenant } from "@/server/admin/tenants";

export const metadata: Metadata = { title: "Edit tenant" };

export default async function EditTenantPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("directory:read");
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();

  const tenant = await getTenant(parsed.data).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const { buildings, categories } = await loadPlacementOptions();

  return (
    <>
      <PageHeader
        back={{ href: "/admin/tenants", label: "Tenants" }}
        title={tenant.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>/{tenant.slug}</span>
            <StatusBadge status={tenant.isActive ? "ACTIVE" : "SUSPENDED"} label={tenant.isActive ? "Active" : "Inactive"} />
          </span>
        }
        actions={<DeleteTenantButton id={tenant.id} name={tenant.name} />}
      />
      {/* Keyed by the save time so a successful save reloads the form from the stored values. */}
      <TenantForm key={tenant.updatedAt.toISOString()} tenant={toFormData(tenant)} buildings={buildings} categories={categories} />
    </>
  );
}
