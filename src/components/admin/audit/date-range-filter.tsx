"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";

const dateClass = "h-10 rounded-full border border-line bg-background px-3 text-sm font-medium";

/**
 * "From" / "to" calendar days in **Dili time**, kept in the URL as `?from=YYYY-MM-DD&to=YYYY-MM-DD`.
 * The server turns them into 00:00:00 and 23:59:59.999 Asia/Dili. Drop it inside <FilterBar>.
 */
export function DateRangeFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const urlFrom = params.get("from") ?? "";
  const urlTo = params.get("to") ?? "";
  const urlKey = `${urlFrom}|${urlTo}`;

  // Local copies keep the native date pickers responsive; they re-sync when the URL changes elsewhere (e.g. "Clear").
  const [from, setFrom] = useState(urlFrom);
  const [to, setTo] = useState(urlTo);
  const [seen, setSeen] = useState(urlKey);
  if (seen !== urlKey) {
    setSeen(urlKey);
    setFrom(urlFrom);
    setTo(urlTo);
  }

  function push(key: "from" | "to", value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", pending && "opacity-70")}>
      <label className="inline-flex items-center gap-2 text-sm font-medium text-muted">
        From
        <input
          type="date"
          className={dateClass}
          value={from}
          max={to || undefined}
          onChange={(e) => {
            setFrom(e.target.value);
            push("from", e.target.value);
          }}
        />
      </label>
      <label className="inline-flex items-center gap-2 text-sm font-medium text-muted">
        To
        <input
          type="date"
          className={dateClass}
          value={to}
          min={from || undefined}
          onChange={(e) => {
            setTo(e.target.value);
            push("to", e.target.value);
          }}
        />
      </label>
      <span className="text-xs text-muted">Dili time</span>
      {from || to ? (
        <button
          type="button"
          className="text-xs font-semibold text-ocean-ink hover:underline"
          onClick={() => {
            setFrom("");
            setTo("");
            const next = new URLSearchParams(params.toString());
            next.delete("from");
            next.delete("to");
            next.delete("page");
            const qs = next.toString();
            startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
          }}
        >
          Clear dates
        </button>
      ) : null}
    </div>
  );
}
