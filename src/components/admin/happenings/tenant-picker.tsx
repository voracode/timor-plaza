"use client";

import { Loader2, Search, Store, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { adminFetch } from "@/components/admin/api";
import { controlClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export interface TenantOption {
  id: string;
  name: string;
}

interface TenantPage {
  items: { id: string; name: string; unitNumber: string | null; building: { shortName: string } | null }[];
}

/**
 * Searchable single-select for the tenant an event or promo belongs to. Results come from the
 * directory API as you type (so it scales past a dropdown's worth of tenants).
 */
export function TenantPicker({ id, value, onChange, disabled }: { id: string; value: TenantOption | null; onChange: (tenant: TenantOption | null) => void; disabled?: boolean }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TenantPage["items"] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(0);

  function search(text: string) {
    setQuery(text);
    window.clearTimeout(timer.current);
    const q = text.trim();
    if (q.length < 2) {
      latest.current += 1;
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    timer.current = window.setTimeout(async () => {
      const ticket = ++latest.current;
      try {
        const page = await adminFetch<TenantPage>("/api/admin/tenants", { query: { q, pageSize: 8 } });
        if (ticket === latest.current) setResults(page.items);
      } catch {
        if (ticket === latest.current) {
          setResults([]);
          setFailed(true);
        }
      } finally {
        if (ticket === latest.current) setLoading(false);
      }
    }, 300);
  }

  if (value) {
    return (
      <div className={cn(controlClass, "flex items-center justify-between gap-3")}>
        <span className="flex min-w-0 items-center gap-2">
          <Store className="size-4 shrink-0 text-muted" aria-hidden />
          <span id={id} className="truncate font-medium">
            {value.name}
          </span>
        </span>
        {!disabled ? (
          <button type="button" onClick={() => onChange(null)} aria-label={`Unlink ${value.name}`} className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line/70 hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={results !== null}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        disabled={disabled}
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder="Search tenants by name…"
        className={cn(controlClass, "pl-10")}
      />
      {loading ? <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden /> : null}
      {results !== null ? (
        <ul id={listId} role="listbox" aria-label="Matching tenants" className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-xl">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted">{failed ? "Could not search tenants." : "No tenant matches."}</li>
          ) : (
            results.map((t) => (
              <li key={t.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ id: t.id, name: t.name });
                    setQuery("");
                    setResults(null);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-line/60"
                >
                  <span className="truncate font-medium">{t.name}</span>
                  <span className="shrink-0 text-xs text-muted">{[t.building?.shortName, t.unitNumber].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
