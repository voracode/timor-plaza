import { Clapperboard, Plus, Star } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Card, DataTable, EmptyState, PageHeader, Pagination, StatusBadge, listHref, type Column } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { parseListQuery, type RawSearchParams } from "@/components/admin/happenings/params";
import { scheduleSummary } from "@/components/admin/happenings/schedule";
import { EVENT_TYPES, PUBLISH_STATUSES, TYPE_LABELS } from "@/components/admin/happenings/types";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { eventListQuerySchema } from "@/lib/validation/admin";
import { listEvents } from "@/server/admin/events";

export const metadata: Metadata = { title: "Events, promos & news" };

type Row = Awaited<ReturnType<typeof listEvents>>["items"][number];

const TYPE_TONE = { EVENT: "ocean", PROMO: "amber", NEWS: "teal" } as const;

const columns: Column<Row>[] = [
  {
    key: "title",
    header: "Title",
    cell: (e) => (
      <span className="flex items-center gap-3">
        {e.posterUrl ? (
          <Image src={e.posterUrl} alt="" width={48} height={60} unoptimized className="h-15 w-12 shrink-0 rounded-lg border border-line object-cover" />
        ) : (
          <span aria-hidden className="h-15 w-12 shrink-0 rounded-lg border border-dashed border-line bg-line/40" />
        )}
        <span className="min-w-0">
          <span className="block max-w-[22rem] truncate">{e.titleEn}</span>
          {e.tenant ? <span className="block truncate text-xs font-normal text-muted">{e.tenant.name}</span> : null}
        </span>
      </span>
    ),
  },
  { key: "type", header: "Type", cell: (e) => <Badge tone={TYPE_TONE[e.type]}>{TYPE_LABELS[e.type]}</Badge> },
  { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
  {
    key: "schedule",
    header: "Schedule (Dili time)",
    className: "hidden md:table-cell",
    cell: (e) => (
      <span className="block max-w-[20rem] text-muted">
        {scheduleSummary({ isRecurring: e.isRecurring, recurrenceJson: e.recurrenceJson, recurrenceRule: e.recurrenceRule, startsAt: e.startsAt?.toISOString(), expiresAt: e.expiresAt?.toISOString() })}
      </span>
    ),
  },
  {
    key: "featured",
    header: "Featured",
    className: "text-center",
    cell: (e) =>
      e.isFeatured ? (
        <>
          <Star className="mx-auto size-4 fill-amber text-amber" aria-hidden />
          <span className="sr-only">Featured</span>
        </>
      ) : (
        <span className="text-muted/60" aria-label="Not featured">
          –
        </span>
      ),
  },
];

export default async function HappeningsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePagePermission("content:read");
  const sp = await searchParams;
  const query = parseListQuery(eventListQuerySchema, sp);
  const page = await listEvents(query);
  const filtered = Boolean(query.q || query.type || query.status);

  return (
    <>
      <PageHeader
        title="Events, promos & news"
        description="Everything that appears under Happenings on the public site. Times are Dili time."
        actions={
          <>
            <Link href="/admin/happenings/cinema" className={buttonVariants({ variant: "outline" })}>
              <Clapperboard className="size-4" aria-hidden />
              Cinema
            </Link>
            {can(user.role, "content:create") ? (
              <Link href="/admin/happenings/new" className={buttonVariants({})}>
                <Plus className="size-4" aria-hidden />
                New
              </Link>
            ) : null}
          </>
        }
      />

      <Card>
        <FilterBar
          searchPlaceholder="Search titles…"
          filters={[
            { name: "type", label: "Type", allLabel: "All types", options: EVENT_TYPES.map((t) => ({ value: t, label: TYPE_LABELS[t] })) },
            { name: "status", label: "Status", allLabel: "All statuses", options: PUBLISH_STATUSES.map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() })) },
          ]}
        />
        <DataTable
          caption="Events, promos and news"
          columns={columns}
          rows={page.items}
          rowKey={(e) => e.id}
          rowHref={(e) => `/admin/happenings/${e.id}`}
          empty={
            <EmptyState
              title={filtered ? "Nothing matches these filters" : "No events, promos or news yet"}
              description={filtered ? "Try a different search or clear the filters." : "Create the first one to show it on the public site."}
              action={
                !filtered && can(user.role, "content:create") ? (
                  <Link href="/admin/happenings/new" className={buttonVariants({})}>
                    <Plus className="size-4" aria-hidden />
                    New
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/happenings", sp, { page: p })} />
      </Card>
    </>
  );
}
