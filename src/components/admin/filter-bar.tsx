"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSpec {
  /** Query-string key, e.g. "status". */
  name: string;
  label: string;
  options: FilterOption[];
  /** Label of the "no filter" choice. */
  allLabel?: string;
}

/** Search field with its own text state; remounted (via `key`) when the URL's `q` changes elsewhere. */
function SearchBox({ initial, placeholder, onCommit }: { initial: string; placeholder: string; onCommit: (value: string) => void }) {
  const [q, setQ] = useState(initial);
  const timer = useRef<number | undefined>(undefined);

  return (
    <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
      <span className="sr-only">Search</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          window.clearTimeout(timer.current);
          const value = e.target.value;
          timer.current = window.setTimeout(() => onCommit(value.trim()), 350);
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border border-line bg-background pr-4 pl-9 text-sm placeholder:text-muted/70"
      />
    </label>
  );
}

/**
 * Search box + dropdown filters that live in the URL (`?q=…&status=…`), so every list is
 * shareable, back-button friendly and rendered on the server. Changing a filter resets `page`.
 */
export function FilterBar({ search = true, searchPlaceholder = "Search…", filters = [], children }: { search?: boolean; searchPlaceholder?: string; filters?: FilterSpec[]; children?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const urlQ = params.get("q") ?? "";

  function push(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const active = (search && urlQ) || filters.some((f) => params.get(f.name));

  return (
    <div className={cn("flex flex-wrap items-center gap-2 border-b border-line px-4 py-3", pending && "opacity-70")}>
      {search ? <SearchBox key={urlQ} initial={urlQ} placeholder={searchPlaceholder} onCommit={(value) => push({ q: value || null })} /> : null}

      {filters.map((f) => (
        <label key={f.name} className="inline-flex items-center">
          <span className="sr-only">{f.label}</span>
          <select value={params.get(f.name) ?? ""} onChange={(e) => push({ [f.name]: e.target.value || null })} className="h-10 rounded-full border border-line bg-background px-4 pr-8 text-sm font-medium">
            <option value="">{f.allLabel ?? f.label}</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}

      {children}

      {active ? (
        <button type="button" onClick={() => startTransition(() => router.replace(pathname, { scroll: false }))} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted hover:text-foreground">
          <X className="size-4" aria-hidden />
          Clear
        </button>
      ) : null}
    </div>
  );
}
