import { Building2, ImageUp, Plus, Star, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/admin/filter-bar";
import { Card, DataTable, EmptyState, PageHeader, Pagination, listHref, type Column } from "@/components/admin/ui";
import { LogoThumb } from "@/components/admin/tenants/logo-thumb";
import { loadPlacementOptions } from "@/components/admin/tenants/queries";
import { CATEGORY_KIND_LABELS, TENANT_TYPE_LABELS, TENANT_TYPE_OPTIONS } from "@/components/admin/tenants/tenant-types";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { tenantListQuerySchema } from "@/lib/validation/admin";
import { listTenants } from "@/server/admin/tenants";

export const metadata: Metadata = { title: "Tenants & logos" };

type SearchParams = Record<string, string | string[] | undefined>;
type TenantRow = Awaited<ReturnType<typeof listTenants>>["items"][number];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** URL filters → the API's query shape. Anything invalid falls back to "no filter". */
function parseListQuery(sp: SearchParams) {
  const type = first(sp.type);
  const raw = {
    page: first(sp.page),
    q: first(sp.q),
    // `type` is the narrower filter; when it is set, `group` would only fight it in the API.
    type,
    group: type ? undefined : first(sp.group),
    buildingId: first(sp.building),
    categoryId: first(sp.category),
    featured: first(sp.featured),
    active: first(sp.active),
  };
  const parsed = tenantListQuerySchema.safeParse(raw);
  return parsed.success ? parsed.data : tenantListQuerySchema.parse({});
}

function placement(t: TenantRow): string {
  return [t.building?.shortName, t.floor?.code, t.unitNumber].filter(Boolean).join(" · ");
}

export default async function TenantsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("directory:read");
  const sp = await searchParams;
  const canCreate = can(user.role, "tenant:create");
  const canLogos = can(user.role, "logo:upload");

  const [page, options] = await Promise.all([listTenants(parseListQuery(sp)), loadPlacementOptions()]);

  const columns: Column<TenantRow>[] = [
    {
      key: "tenant",
      header: "Tenant",
      cell: (t) => (
        <span className="flex items-center gap-3">
          <LogoThumb name={t.name} logoUrl={t.logoUrl} />
          <span className="min-w-0">
            <span className="block truncate">{t.name}</span>
            <span className="block truncate text-xs font-normal text-muted">{t.slug}</span>
          </span>
        </span>
      ),
    },
    { key: "type", header: "Type", cell: (t) => <span className="whitespace-nowrap">{TENANT_TYPE_LABELS[t.tenantType]}</span> },
    { key: "category", header: "Category", className: "hidden md:table-cell", cell: (t) => t.category?.nameEn ?? <span className="text-muted">None</span> },
    { key: "placement", header: "Placement", className: "hidden lg:table-cell", cell: (t) => placement(t) || <span className="text-muted">Not placed</span> },
    {
      key: "featured",
      header: "Featured",
      className: "text-center",
      cell: (t) =>
        t.isFeatured ? (
          <span className="inline-flex text-amber-ink">
            <Star className="size-4 fill-current" aria-hidden />
            <span className="sr-only">Featured</span>
          </span>
        ) : (
          <span className="text-muted">
            <span aria-hidden>–</span>
            <span className="sr-only">Not featured</span>
          </span>
        ),
    },
    { key: "status", header: "Status", cell: (t) => <Badge tone={t.isActive ? "emerald" : "neutral"}>{t.isActive ? "Active" : "Inactive"}</Badge> },
  ];

  const filtering = Object.keys(sp).some((k) => k !== "page" && first(sp[k]));

  return (
    <>
      <PageHeader
        title="Tenants & logos"
        description="Every store, restaurant, office and embassy shown in the public directory."
        actions={
          <>
            <Link href="/admin/tenants/buildings" className={buttonVariants({ variant: "outline", size: "md" })}>
              <Building2 className="size-4" aria-hidden />
              Buildings & categories
            </Link>
            {canLogos ? (
              <Link href="/admin/tenants/logos" className={buttonVariants({ variant: "outline", size: "md" })}>
                <ImageUp className="size-4" aria-hidden />
                Import logos
              </Link>
            ) : null}
            {canCreate ? (
              <Link href="/admin/tenants/new" className={buttonVariants({ variant: "primary", size: "md" })}>
                <Plus className="size-4" aria-hidden />
                New tenant
              </Link>
            ) : null}
          </>
        }
      />

      <Card>
        <FilterBar
          searchPlaceholder="Search name, legal name or slug"
          filters={[
            {
              name: "group",
              label: "Group",
              allLabel: "All groups",
              options: [
                { value: "stores", label: "Stores & dining" },
                { value: "corporate", label: "Corporate & embassies" },
              ],
            },
            { name: "type", label: "Type", allLabel: "All types", options: TENANT_TYPE_OPTIONS },
            { name: "building", label: "Building", allLabel: "All buildings", options: options.buildings.map((b) => ({ value: b.id, label: b.name })) },
            {
              name: "category",
              label: "Category",
              allLabel: "All categories",
              options: options.categories.map((c) => ({ value: c.id, label: `${c.nameEn} (${CATEGORY_KIND_LABELS[c.kind] ?? c.kind})` })),
            },
            {
              name: "active",
              label: "Status",
              allLabel: "Active & inactive",
              options: [
                { value: "true", label: "Active only" },
                { value: "false", label: "Inactive only" },
              ],
            },
            {
              name: "featured",
              label: "Featured",
              allLabel: "Featured or not",
              options: [
                { value: "true", label: "Featured only" },
                { value: "false", label: "Not featured" },
              ],
            },
          ]}
        />
        <DataTable
          caption="Tenants"
          columns={columns}
          rows={page.items}
          rowKey={(t) => t.id}
          rowHref={(t) => `/admin/tenants/${t.id}`}
          empty={
            <EmptyState
              icon={<Store className="size-6" aria-hidden />}
              title={filtering ? "No tenants match these filters" : "No tenants yet"}
              description={filtering ? "Try a different search, or clear the filters." : "Add the first tenant to start building the directory."}
              action={
                canCreate && !filtering ? (
                  <Link href="/admin/tenants/new" className={buttonVariants({ variant: "primary", size: "md" })}>
                    <Plus className="size-4" aria-hidden />
                    New tenant
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/tenants", sp, { page: p })} />
      </Card>
    </>
  );
}
