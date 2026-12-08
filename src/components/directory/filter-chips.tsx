import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** A filter option rendered as a link: active state, optional count, no JavaScript needed. */
export function Chip({
  href,
  active,
  count,
  children,
}: {
  href: string;
  active?: boolean;
  count?: number;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
        active ? "border-foreground bg-foreground text-background" : "border-line bg-surface text-foreground hover:bg-line/60",
      )}
    >
      {children}
      {count !== undefined ? <span className={cn("text-xs", active ? "opacity-80" : "text-muted")}>{count}</span> : null}
    </Link>
  );
}

export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
      {children}
    </div>
  );
}

/** Previous / next with "Page x of y". Hidden when everything fits on one page. */
export function Pagination({
  page,
  pages,
  hrefFor,
  labels,
}: {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
  labels: { previous: string; next: string; summary: string };
}) {
  if (pages <= 1) return null;
  const base = "inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-semibold";

  return (
    <nav aria-label={labels.summary} className="mt-10 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={cn(base, "hover:bg-line/60")}>
          <ChevronLeft className="size-4" aria-hidden />
          {labels.previous}
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-muted">{labels.summary}</p>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={cn(base, "hover:bg-line/60")}>
          {labels.next}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
