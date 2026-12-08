import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { loadPlacementOptions } from "@/components/admin/tenants/queries";
import { TenantForm } from "@/components/admin/tenants/tenant-form";
import { requirePagePermission } from "@/lib/auth-guards";

export const metadata: Metadata = { title: "New tenant" };

export default async function NewTenantPage() {
  await requirePagePermission("tenant:create");
  const { buildings, categories } = await loadPlacementOptions();

  return (
    <>
      <PageHeader back={{ href: "/admin/tenants", label: "Tenants" }} title="New tenant" description="Add a store, restaurant, office or embassy to the public directory." />
      <TenantForm buildings={buildings} categories={categories} />
    </>
  );
}
