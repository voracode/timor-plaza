import { Building2, Plus, Ruler, Star, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/admin/filter-bar";
import { SPACE_STATUSES, SPACE_STATUS_LABELS, SPACE_TYPES, SPACE_TYPE_LABELS } from "@/components/admin/leasing/types";
import { Card, DataTable, EmptyState, PageHeader, Pagination, StatCard, StatusBadge, listHref, type Column } from "@/components/admin/ui";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { formatUsd } from "@/lib/format";
import { can } from "@/lib/rbac";
import { availabilitySummary, loadBuildingOptions, loadSpaces, openLeadCounts, parseSpaceFilters, type RawSearchParams } from "./data";

export const metadata: Metadata = { title: "Leasing spaces" };

const sqmFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export default async function LeasingPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePagePermission("leasingSpace:read");
  const sp = await searchParams;
  const filters = parseSpaceFilters(sp);

  const [result, summary, buildings] = await Promise.all([loadSpaces(filters), availabilitySummary(), loadBuildingOptions()]);
  const showLeads = can(user.role, "leasingInquiry:read");
  const leadCounts = showLeads ? await openLeadCounts(result.items.map((s) => s.id)) : new Map<string, number>();

  type Row = (typeof result.items)[number];
  const columns: Column<Row>[] = [
    {
      key: "code",
      header: "Unit",
      cell: (s) => (
        <span className="inline-flex items-center gap-1.5">
          {s.code}
          {s.isFeatured ? (
            <>
              <Star className="size-3.5 fill-amber text-amber" aria-hidden />
              <span className="sr-only">Featured</span>
            </>
          ) : null}
        </span>
      ),
    },
    {
      key: "location",
      header: "Building / floor",
      cell: (s) => (
        <span>
          {s.building.shortName}
          {s.floor ? <span className="text-muted"> · {s.floor.code}</span> : null}
        </span>
      ),
    },
    { key: "type", header: "Type", cell: (s) => SPACE_TYPE_LABELS[s.spaceType] },
    { key: "area", header: "Area", className: "text-right tabular-nums", cell: (s) => `${sqmFormat.format(Number(s.areaSqm.toString()))} sqm` },
    { key: "rate", header: "Monthly rate", className: "text-right tabular-nums", cell: (s) => <span className="font-semibold">{formatUsd(s.monthlyRateUsd)}</span> },
    {
      key: "perSqm",
      header: "Per sqm",
      className: "hidden text-right whitespace-nowrap text-muted tabular-nums lg:table-cell",
      cell: (s) => {
        const area = Number(s.areaSqm.toString());
        return area > 0 ? formatUsd(Number(s.monthlyRateUsd.toString()) / area) : "—";
      },
    },
    { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
    ...(showLeads
      ? [
          {
            key: "leads",
            header: "Open leads",
            className: "text-right tabular-nums",
            cell: (s: Row) => {
              const n = leadCounts.get(s.id) ?? 0;
              return n > 0 ? <span className="font-semibold">{n}</span> : <span className="text-muted">0</span>;
            },
          } satisfies Column<Row>,
        ]
      : []),
  ];

  const canCreate = can(user.role, "leasingSpace:create");
  const filtered = Boolean(filters.query.q || filters.query.status || filters.query.spaceType || filters.query.buildingId || filters.featured);

  return (
    <>
      <PageHeader
        title="Leasing spaces"
        description="Commercial units for lease across Timor Plaza. Rates are USD per month for the whole unit."
        actions={
          canCreate ? (
            <Link href="/admin/leasing/new" className={buttonVariants({ size: "md" })}>
              <Plus className="size-4" aria-hidden />
              New space
            </Link>
          ) : null
        }
      />

      <section aria-label="Availability summary" className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Available units" value={summary.units} hint="Ready to lease today" icon={<Building2 className="size-5" />} tone="emerald" />
        <StatCard label="Available area" value={`${sqmFormat.format(summary.sqm)} sqm`} hint="Across all available units" icon={<Ruler className="size-5" />} tone="ocean" />
        <StatCard label="Potential rent" value={formatUsd(summary.monthlyUsd)} hint="Per month if every available unit is let" icon={<Wallet className="size-5" />} tone="amber" />
      </section>

      <Card>
        <FilterBar
          searchPlaceholder="Search by unit code…"
          filters={[
            { name: "buildingId", label: "Building", allLabel: "All buildings", options: buildings.map((b) => ({ value: b.id, label: `${b.name} (${b.shortName})` })) },
            { name: "spaceType", label: "Type", allLabel: "All types", options: SPACE_TYPES.map((t) => ({ value: t, label: SPACE_TYPE_LABELS[t] })) },
            { name: "status", label: "Status", allLabel: "All statuses", options: SPACE_STATUSES.map((s) => ({ value: s, label: SPACE_STATUS_LABELS[s] })) },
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
          caption="Leasing spaces"
          columns={columns}
          rows={result.items}
          rowKey={(s) => s.id}
          rowHref={(s) => `/admin/leasing/${s.id}`}
          empty={
            <EmptyState
              title={filtered ? "No spaces match these filters" : "No leasing spaces yet"}
              description={filtered ? "Try a different search or clear the filters." : "Add the first unit to start taking leasing enquiries."}
              icon={<Building2 className="size-6" aria-hidden />}
              action={
                canCreate && !filtered ? (
                  <Link href="/admin/leasing/new" className={buttonVariants({ size: "sm" })}>
                    <Plus className="size-4" aria-hidden />
                    New space
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination page={result.page} totalPages={result.totalPages} total={result.total} pageSize={result.pageSize} hrefFor={(page) => listHref("/admin/leasing", sp, { page })} />
      </Card>
    </>
  );
}
