import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SpaceForm } from "@/components/admin/leasing/space-form";
import { toSpaceDto } from "@/components/admin/leasing/types";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ApiError } from "@/lib/http/errors";
import { getSpace } from "@/server/admin/leasing";
import { loadBuildingOptions } from "../data";

export const metadata: Metadata = { title: "Edit leasing space" };

export default async function EditSpacePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("leasingSpace:read");
  const { id } = await params;

  const [row, buildings] = await Promise.all([
    getSpace(id).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }),
    loadBuildingOptions(),
  ]);
  if (!row) notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/admin/leasing", label: "Leasing spaces" }}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {row.code}
            <StatusBadge status={row.status} />
          </span>
        }
        description={`${row.building.shortName}${row.floor ? ` · ${row.floor.code}` : ""}`}
      />
      <SpaceForm space={toSpaceDto(row)} buildings={buildings} />
    </>
  );
}
