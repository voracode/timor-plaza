import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { SpaceForm } from "@/components/admin/leasing/space-form";
import { requirePagePermission } from "@/lib/auth-guards";
import { loadBuildingOptions } from "../data";

export const metadata: Metadata = { title: "New leasing space" };

export default async function NewSpacePage() {
  await requirePagePermission("leasingSpace:create");
  const buildings = await loadBuildingOptions();

  return (
    <>
      <PageHeader back={{ href: "/admin/leasing", label: "Leasing spaces" }} title="New leasing space" description="Add a unit to the commercial leasing inventory." />
      <SpaceForm space={null} buildings={buildings} />
    </>
  );
}
