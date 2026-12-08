import { Search, SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Container, EmptyState } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import { directoryHref, hasActiveFilters, parseDirectoryParams, type DirectoryParams } from "@/lib/directory-params";
import { cn } from "@/lib/utils";
import { listBuildingSummaries } from "@/server/public/leasing";
import { listDirectory } from "@/server/public/tenants";
import type { DirectoryScope } from "@/server/public/types";
import { Chip, ChipGroup, Pagination } from "./filter-chips";
import { PrecinctMap } from "./precinct-map";
import { TenantCard } from "./tenant-card";

const PAGE_SIZE = 24;

/**
 * Filterable directory used by both /stores and /corporate. All state is in the
 * URL (see lib/directory-params): filters are links, search is a GET form.
 */
export async function DirectoryView({
  scope,
  basePath,
  locale,
  searchParams,
}: {
  scope: DirectoryScope;
  basePath: string;
  locale: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const [t, common] = await Promise.all([getTranslations("Directory"), getTranslations("Common")]);
  const params = parseDirectoryParams(searchParams);
  const href = (change: Partial<DirectoryParams> = {}) => directoryHref(basePath, params, change);

  const [result, buildings] = await Promise.all([
    listDirectory({
      scope,
      group: scope === "stores" ? params.group : undefined,
      q: params.q || undefined,
      category: params.category || undefined,
      building: params.building || undefined,
      floor: params.floor || undefined,
      page: params.page,
      pageSize: PAGE_SIZE,
      locale,
    }),
    listBuildingSummaries(),
  ]);

  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const from = result.total === 0 ? 0 : (result.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(result.page * PAGE_SIZE, result.total);
  const buildingCounts = new Map(result.buildings.map((b) => [b.key, b.count]));
  const mapBuildings = buildings.map((b) => ({ code: b.code, shortName: b.shortName, name: b.name, count: buildingCounts.get(b.code) ?? 0 }));

  return (
    <Container className="py-10">
      <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:items-start">
        <aside className="space-y-7 lg:sticky lg:top-24" aria-label={t("searchLabel")}>
          <form action={`/${locale}${basePath}`} method="get" role="search" className="flex gap-2">
            {params.group !== "all" ? <input type="hidden" name="group" value={params.group} /> : null}
            {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
            {params.building ? <input type="hidden" name="building" value={params.building} /> : null}
            {params.floor ? <input type="hidden" name="floor" value={params.floor} /> : null}
            <label htmlFor="directory-q" className="sr-only">
              {t("searchLabel")}
            </label>
            <input
              id="directory-q"
              name="q"
              type="search"
              defaultValue={params.q}
              placeholder={t("searchPlaceholder")}
              maxLength={60}
              className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5"
            />
            <Button type="submit" size="icon" aria-label={t("searchButton")}>
              <Search className="size-4" aria-hidden />
            </Button>
          </form>

          {scope === "stores" ? (
            <ChipGroup label={t("filterGroup")}>
              {(["all", "stores", "dining"] as const).map((g) => (
                <Chip key={g} href={href({ group: g })} active={params.group === g}>
                  {t(`groups.${g}`)}
                </Chip>
              ))}
            </ChipGroup>
          ) : null}

          <section aria-labelledby="map-title" className="rounded-card border border-line bg-surface p-4">
            <h2 id="map-title" className="text-sm font-semibold">
              {t("mapTitle")}
            </h2>
            <p className="mt-0.5 mb-3 text-xs text-muted">
              {t("mapHint")} {t("mapSchematic")}
            </p>
            <PrecinctMap
              buildings={mapBuildings}
              selected={params.building}
              hrefFor={(code) => href({ building: code as DirectoryParams["building"] })}
              label={t("mapTitle")}
              countLabel={(n) => t("mapCount", { count: n })}
            />
          </section>

          {params.building && result.floors.length > 0 ? (
            <ChipGroup label={t("filterFloor")}>
              <Chip href={href({ floor: "" })} active={!params.floor}>
                {common("all")}
              </Chip>
              {result.floors.map((f) => (
                <Chip key={f.key} href={href({ floor: f.key })} active={params.floor === f.key} count={f.count}>
                  {f.label}
                </Chip>
              ))}
            </ChipGroup>
          ) : null}

          <ChipGroup label={t("filterCategory")}>
            <Chip href={href({ category: "" })} active={!params.category}>
              {common("all")}
            </Chip>
            {result.categories.map((c) => (
              <Chip key={c.key} href={href({ category: c.key })} active={params.category === c.key} count={c.count}>
                {c.label}
              </Chip>
            ))}
          </ChipGroup>

          {hasActiveFilters(params) ? (
            <Link href={basePath} scroll={false} className="inline-block text-sm font-semibold text-ocean-ink underline underline-offset-4">
              {common("clearFilters")}
            </Link>
          ) : null}
        </aside>

        <div>
          <p className={cn("mb-4 text-sm text-muted")} aria-live="polite">
            {result.total > 0 ? t("showing", { from, to, total: result.total }) : common("noResults")}
          </p>

          {result.items.length > 0 ? (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {result.items.map((tenant, i) => (
                <li key={tenant.id}>
                  <TenantCard tenant={tenant} scope={scope} priority={i < 4} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<SearchX className="size-6" aria-hidden />}
              title={t("noResults")}
              body={t("noResultsHint")}
              action={
                <Link href={basePath} className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:bg-line/60">
                  {common("clearFilters")}
                </Link>
              }
            />
          )}

          <Pagination
            page={result.page}
            pages={pages}
            hrefFor={(page) => href({ page })}
            labels={{ previous: common("previous"), next: common("next"), summary: common("page", { page: result.page, pages }) }}
          />
        </div>
      </div>
    </Container>
  );
}
