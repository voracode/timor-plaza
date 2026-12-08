"use client";

import { Briefcase, Building2, Loader2, Search, Sparkles, Store, Utensils } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Modal } from "@/components/ui/modal";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

interface Hit {
  id: string;
  group: GroupKey;
  title: string;
  subtitle: string | null;
  href: string;
}

const GROUPS = ["stores", "dining", "corporate", "events", "jobs"] as const;
type GroupKey = (typeof GROUPS)[number];

const GROUP_ICON = {
  stores: Store,
  dining: Utensils,
  corporate: Building2,
  events: Sparkles,
  jobs: Briefcase,
} as const;

/** The outcome of the last request, tagged with the query it answers. */
type Result = { query: string; status: "loading" | "error" | "done"; hits: Hit[] };

const SearchContext = createContext<{ open: (initialQuery?: string) => void } | null>(null);

/** Open the Cmd/Ctrl+K palette from anywhere (header button, hero search, …). */
export function useSearchPalette() {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearchPalette must be used inside <SearchProvider>");
  return ctx;
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState("");

  const open = useCallback((q = "") => {
    setInitialQuery(q);
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  // Global shortcut: ⌘K on macOS, Ctrl+K elsewhere.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <SearchContext.Provider value={value}>
      {children}
      <SearchPalette open={isOpen} onClose={close} initialQuery={initialQuery} />
    </SearchContext.Provider>
  );
}

function SearchPalette({ open, onClose, initialQuery }: { open: boolean; onClose: () => void; initialQuery: string }) {
  const t = useTranslations("Search");
  return (
    <Modal open={open} onClose={onClose} label={t("title")} closeLabel={t("close")} className="mt-[8vh] max-w-2xl">
      <PaletteBody onClose={onClose} initialQuery={initialQuery} />
    </Modal>
  );
}

function PaletteBody({ onClose, initialQuery }: { onClose: () => void; initialQuery: string }) {
  const t = useTranslations("Search");
  const locale = useLocale();
  const router = useRouter();
  const listId = useId();

  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<Result | null>(null);
  const [active, setActive] = useState(0);

  const trimmed = query.trim();
  const tooShort = trimmed.length < 2;

  // State is only ever set from the async callbacks below, never synchronously in the effect.
  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setResult({ query: trimmed, status: "loading", hits: [] });
      try {
        const res = await fetch(`/api/search?${new URLSearchParams({ q: trimmed, locale, limit: "5" })}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { groups: Partial<Record<GroupKey, Omit<Hit, "group">[]>> };
        const hits = GROUPS.flatMap((group) => (data.groups[group] ?? []).map((h) => ({ ...h, group })));
        setActive(0);
        setResult({ query: trimmed, status: "done", hits });
      } catch (error) {
        if ((error as Error).name !== "AbortError") setResult({ query: trimmed, status: "error", hits: [] });
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, tooShort, locale]);

  // What to show is derived: a result for an older query counts as "still loading".
  const view: "idle" | "loading" | "error" | "done" = tooShort
    ? "idle"
    : result && result.query === trimmed
      ? result.status
      : "loading";
  const hits = view === "done" && result ? result.hits : [];

  const go = (hit: Hit) => {
    onClose();
    router.push(hit.href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!hits.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + hits.length) % hits.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const hit = hits[active];
      if (hit) go(hit);
    }
  };

  // Keep the highlighted option in view while arrowing through a long list.
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-line px-5 py-4 pr-16">
        {view === "loading" ? (
          <Loader2 className="size-5 shrink-0 animate-spin text-muted" aria-hidden />
        ) : (
          <Search className="size-5 shrink-0 text-muted" aria-hidden />
        )}
        <input
          data-autofocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("placeholder")}
          aria-label={t("title")}
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={hits.length ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          className="w-full bg-transparent text-lg outline-none placeholder:text-muted/70"
        />
      </div>

      <div className="max-h-[60vh] min-h-24 overflow-y-auto p-2" aria-live="polite">
        {view === "idle" ? <p className="px-3 py-6 text-center text-sm text-muted">{t("hint")}</p> : null}
        {view === "loading" ? <p className="px-3 py-6 text-center text-sm text-muted">{t("searching")}</p> : null}
        {view === "error" ? <p className="px-3 py-6 text-center text-sm text-crimson-ink">{t("error")}</p> : null}
        {view === "done" && hits.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted">{t("empty", { query: trimmed })}</p>
        ) : null}

        {hits.length > 0 ? (
          <ul id={listId} role="listbox" aria-label={t("title")}>
            {hits.map((hit, index) => {
              const Icon = GROUP_ICON[hit.group];
              const firstOfGroup = index === 0 || hits[index - 1]?.group !== hit.group;
              return (
                <li key={`${hit.group}-${hit.id}`} role="presentation">
                  {firstOfGroup ? (
                    <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                      {t(`groups.${hit.group}`)}
                    </p>
                  ) : null}
                  <div
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(hit)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5",
                      index === active ? "bg-line/70" : "hover:bg-line/40",
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{hit.title}</span>
                      {hit.subtitle ? <span className="block truncate text-sm text-muted">{hit.subtitle}</span> : null}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <p className="hidden border-t border-line px-5 py-2.5 text-xs text-muted sm:block">{t("navigateHint")}</p>
    </div>
  );
}
