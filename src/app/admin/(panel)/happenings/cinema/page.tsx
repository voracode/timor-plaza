import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { z } from "zod";
import { Card, DataTable, EmptyState, PageHeader, Pagination, StatusBadge, humanize, listHref, type Column } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { parseListQuery, type RawSearchParams } from "@/components/admin/happenings/params";
import { MOVIE_STATUSES } from "@/components/admin/happenings/types";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { pageQuerySchema } from "@/lib/validation/admin";
import { getMovie, listMovies } from "@/server/admin/cinema";

export const metadata: Metadata = { title: "Cinema" };

const querySchema = pageQuerySchema.extend({ status: z.enum(["NOW_SHOWING", "COMING_SOON"]).optional() });

type Row = Awaited<ReturnType<typeof listMovies>>["items"][number] & { upcoming: number };

const columns: Column<Row>[] = [
  {
    key: "title",
    header: "Movie",
    cell: (m) => (
      <span className="flex items-center gap-3">
        {m.posterUrl ? (
          <Image src={m.posterUrl} alt="" width={40} height={60} unoptimized className="h-15 w-10 shrink-0 rounded-md border border-line object-cover" />
        ) : (
          <span aria-hidden className="h-15 w-10 shrink-0 rounded-md border border-dashed border-line bg-line/40" />
        )}
        <span className="block max-w-[20rem] truncate">{m.title}</span>
      </span>
    ),
  },
  { key: "status", header: "Status", cell: (m) => <StatusBadge status={m.status} label={humanize(m.status)} /> },
  { key: "genre", header: "Genre", className: "hidden md:table-cell", cell: (m) => m.genre ?? <span className="text-muted/60">–</span> },
  { key: "duration", header: "Duration", className: "hidden md:table-cell tabular-nums", cell: (m) => (m.durationMin ? `${m.durationMin} min` : <span className="text-muted/60">–</span>) },
  { key: "rating", header: "Rating", className: "hidden sm:table-cell", cell: (m) => m.rating ?? <span className="text-muted/60">–</span> },
  { key: "upcoming", header: "Upcoming showtimes", className: "text-right tabular-nums", cell: (m) => m.upcoming },
];

/** The list only carries a total showtime count; "upcoming" needs the showtimes themselves. */
async function withUpcoming(movies: Omit<Row, "upcoming">[]): Promise<Row[]> {
  const nowMs = Date.now();
  return Promise.all(
    movies.map(async (m) => {
      if (m._count.showtimes === 0) return { ...m, upcoming: 0 };
      const full = await getMovie(m.id);
      return { ...m, upcoming: full.showtimes.filter((s) => s.isActive && s.startsAt.getTime() >= nowMs).length };
    }),
  );
}

export default async function CinemaPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePagePermission("content:read");
  const sp = await searchParams;
  const query = parseListQuery(querySchema, sp);
  const page = await listMovies(query);

  const items = await withUpcoming(page.items);

  const filtered = Boolean(query.q || query.status);
  const canManage = can(user.role, "cinema:manage");

  return (
    <>
      <PageHeader
        title="Cinema"
        back={{ href: "/admin/happenings", label: "Events, promos & news" }}
        description="Movies and their showtimes for the cinema page. Showtimes are Dili time."
        actions={
          canManage ? (
            <Link href="/admin/happenings/cinema/new" className={buttonVariants({})}>
              <Plus className="size-4" aria-hidden />
              New movie
            </Link>
          ) : undefined
        }
      />

      <Card>
        <FilterBar searchPlaceholder="Search title or genre…" filters={[{ name: "status", label: "Status", allLabel: "All statuses", options: MOVIE_STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]} />
        <DataTable
          caption="Movies"
          columns={columns}
          rows={items}
          rowKey={(m) => m.id}
          rowHref={(m) => `/admin/happenings/cinema/${m.id}`}
          empty={
            <EmptyState
              title={filtered ? "No movie matches these filters" : "No movies yet"}
              description={filtered ? "Try a different search or clear the filters." : "Add a movie, then its showtimes."}
              action={
                !filtered && canManage ? (
                  <Link href="/admin/happenings/cinema/new" className={buttonVariants({})}>
                    <Plus className="size-4" aria-hidden />
                    New movie
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/happenings/cinema", sp, { page: p })} />
      </Card>
    </>
  );
}
