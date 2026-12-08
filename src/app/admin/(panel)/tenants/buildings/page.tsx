import type { Metadata } from "next";
import { BuildingsManager, type BuildingDto } from "@/components/admin/tenants/buildings-manager";
import { CATEGORY_KIND_LABELS } from "@/components/admin/tenants/tenant-types";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { listBuildings, listCategories } from "@/server/admin/buildings";

export const metadata: Metadata = { title: "Buildings & categories" };

export default async function BuildingsPage() {
  const user = await requirePagePermission("directory:read");
  const [buildings, categories] = await Promise.all([listBuildings(), listCategories()]);

  const dtos: BuildingDto[] = buildings.map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    shortName: b.shortName,
    descriptionEn: b.descriptionEn,
    descriptionTet: b.descriptionTet,
    descriptionPt: b.descriptionPt,
    descriptionId: b.descriptionId,
    sortOrder: b.sortOrder,
    isActive: b.isActive,
    tenantCount: b._count.tenants,
    spaceCount: b._count.leasingSpaces,
    floors: b.floors.map((f) => ({ id: f.id, code: f.code, name: f.name, sortOrder: f.sortOrder })),
  }));

  const kinds = [...new Set(categories.map((c) => c.kind))];

  return (
    <>
      <PageHeader
        back={{ href: "/admin/tenants", label: "Tenants" }}
        title="Buildings & categories"
        description={
          can(user.role, "building:manage")
            ? "Rename and reorder the precinct's buildings and manage their floors. Floors feed the tenant and leasing forms."
            : "The precinct's buildings, floors and directory categories. Your role can view them but not change them."
        }
      />

      <section aria-labelledby="buildings-heading">
        <h2 id="buildings-heading" className="mb-3 text-lg font-bold tracking-tight">
          Buildings & floors
        </h2>
        <BuildingsManager buildings={dtos} />
      </section>

      <section aria-labelledby="categories-heading" className="mt-10">
        <h2 id="categories-heading" className="mb-1 text-lg font-bold tracking-tight">
          Categories
        </h2>
        <p className="mb-3 text-sm text-muted">Directory, event and job categories in use. They are view-only here: the admin API does not offer category editing yet.</p>
        <Card>
          {categories.length === 0 ? (
            <EmptyState title="No categories" />
          ) : (
            kinds.map((kind) => (
              <div key={kind} className="border-b border-line last:border-b-0">
                <CardHeader title={CATEGORY_KIND_LABELS[kind] ?? kind} description={`${categories.filter((c) => c.kind === kind).length} categories`} className="border-b-0 pb-2" />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] border-collapse text-sm">
                    <caption className="sr-only">{CATEGORY_KIND_LABELS[kind] ?? kind} categories</caption>
                    <thead>
                      <tr className="border-y border-line text-left">
                        {["English", "Tetun", "Português", "Indonesia", "Slug"].map((h) => (
                          <th key={h} scope="col" className="px-5 py-2.5 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {categories
                        .filter((c) => c.kind === kind)
                        .map((c) => (
                          <tr key={c.id}>
                            <th scope="row" className="px-5 py-2.5 text-left font-semibold">
                              {c.nameEn}
                            </th>
                            <td className="px-5 py-2.5 text-muted">{c.nameTet ?? "–"}</td>
                            <td className="px-5 py-2.5 text-muted">{c.namePt ?? "–"}</td>
                            <td className="px-5 py-2.5 text-muted">{c.nameId ?? "–"}</td>
                            <td className="px-5 py-2.5 text-muted">{c.slug}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </Card>
      </section>
    </>
  );
}
