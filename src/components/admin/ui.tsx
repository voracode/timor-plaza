import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Presentational building blocks for the admin panel. All are plain components
 * (no hooks), so they work in Server Components and Client Components alike.
 */

// ─── Page chrome ─────────────────────────────────────────────────────────────

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** "← Tenants" style link above the title. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted text-pretty">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-surface shadow-sm", className)} {...props} />;
}

export function CardHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4", className)}>
      <div>
        <h2 className="text-base font-bold tracking-tight">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function StatCard({ label, value, hint, icon, tone = "ocean" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "ocean" | "crimson" | "amber" | "emerald" | "teal" }) {
  const tones = { ocean: "bg-ocean/10 text-ocean-ink", crimson: "bg-crimson/10 text-crimson-ink", amber: "bg-amber/15 text-amber-ink", emerald: "bg-emerald/10 text-emerald-ink", teal: "bg-teal/10 text-teal-ink" } as const;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon ? <span className={cn("flex size-9 items-center justify-center rounded-xl", tones[tone])}>{icon}</span> : null}
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-line/60 text-muted">{icon ?? <Inbox className="size-6" aria-hidden />}</span>
      <p className="text-base font-semibold">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

// ─── Tables ──────────────────────────────────────────────────────────────────

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Extra classes for both <th> and <td> (width, alignment, `hidden md:table-cell`, …). */
  className?: string;
}

/**
 * Compact data table. Pass `rowHref` to make the first cell's content a link to the row's page.
 * Wrap in a <Card> with a toolbar above; pair with <Pagination/>.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowHref,
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  empty?: ReactNode;
  caption?: string;
}) {
  if (rows.length === 0) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-line text-left">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => {
            const href = rowHref?.(row);
            return (
              <tr key={rowKey(row)} className="transition-colors hover:bg-line/40">
                {columns.map((c, i) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", c.className)}>
                    {i === 0 && href ? (
                      <Link href={href} className="font-semibold text-foreground hover:text-ocean-ink hover:underline">
                        {c.cell(row)}
                      </Link>
                    ) : (
                      c.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, totalPages, total, pageSize, hrefFor }: { page: number; totalPages: number; total: number; pageSize: number; hrefFor: (page: number) => string }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn = "inline-flex h-9 items-center gap-1 rounded-full border border-line px-3 text-sm font-semibold hover:bg-line/60";
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <p className="text-muted">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={btn}>
            <ChevronLeft className="size-4" aria-hidden />
            Previous
          </Link>
        ) : null}
        <span className="px-1 text-muted tabular-nums">
          {page} / {totalPages}
        </span>
        {page < totalPages ? (
          <Link href={hrefFor(page + 1)} className={btn}>
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

/** Build a list URL that keeps the current filters: `listHref("/admin/tenants", searchParams, { page: 2 })`. */
export function listHref(path: string, current: Record<string, string | string[] | undefined>, patch: Record<string, string | number | null | undefined> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v) params.set(key, v);
  }
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || value === "") params.delete(key);
    else params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

// ─── Status badges ───────────────────────────────────────────────────────────

type Tone = NonNullable<React.ComponentProps<typeof Badge>["tone"]>;

const STATUS_TONES: Record<string, Tone> = {
  // content / vacancies
  DRAFT: "neutral",
  PUBLISHED: "emerald",
  ARCHIVED: "neutral",
  OPEN: "emerald",
  CLOSED: "neutral",
  // inquiries
  NEW: "ocean",
  IN_PROGRESS: "amber",
  RESOLVED: "emerald",
  SPAM: "crimson",
  // leasing
  AVAILABLE: "emerald",
  RESERVED: "amber",
  LEASED: "neutral",
  // lead stages
  CONTACTED: "amber",
  SITE_VISIT: "teal",
  NEGOTIATION: "ocean",
  CLOSED_WON: "emerald",
  CLOSED_LOST: "crimson",
  // applications
  SCREENING: "amber",
  INTERVIEW: "teal",
  OFFERED: "emerald",
  HIRED: "emerald",
  REJECTED: "crimson",
  // movies
  NOW_SHOWING: "emerald",
  COMING_SOON: "ocean",
  // users
  ACTIVE: "emerald",
  SUSPENDED: "crimson",
};

export function humanize(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{label ?? humanize(status)}</Badge>;
}

// ─── Form layout ─────────────────────────────────────────────────────────────

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-8 first:border-t-0 first:pt-0 lg:grid-cols-[14rem_1fr]">
      <div>
        <h2 className="text-base font-bold tracking-tight">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-5 mt-8 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur">{children}</div>;
}
