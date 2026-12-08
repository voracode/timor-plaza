import { Building2, Download, Ruler } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Chip, ChipGroup } from "@/components/directory/filter-chips";
import { LeasingForm } from "@/components/forms/leasing-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Container, EmptyState, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { TabsNav } from "@/components/ui/tabs-nav";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { BUILDING_CODES } from "@/lib/directory-params";
import { formatUsd } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { listBuildingSummaries, listSpaces } from "@/server/public/leasing";
import type { SpaceCard } from "@/server/public/types";

export const dynamic = "force-dynamic";

const TYPES = ["RETAIL", "OFFICE", "ATRIUM_BOOTH", "WAREHOUSE"] as const;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Leasing" });
  return pageMetadata({ locale, path: "/corporate/leasing", title: t("title"), description: t("intro") });
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function LeasingPage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const raw = await searchParams;
  const [t, nav] = await Promise.all([getTranslations("Leasing"), getTranslations("Nav")]);

  const type = (TYPES as readonly string[]).includes(one(raw.type)) ? (one(raw.type) as SpaceCard["spaceType"]) : undefined;
  const building = (BUILDING_CODES as readonly string[]).includes(one(raw.building)) ? one(raw.building) : undefined;
  const spaceCode = one(raw.space).slice(0, 30).toUpperCase();

  const [spaces, buildings, allSpaces] = await Promise.all([
    listSpaces({ spaceType: type, building, locale }),
    listBuildingSummaries(),
    listSpaces({ locale }),
  ]);

  const href = (change: { type?: string; building?: string }) => {
    const qs = new URLSearchParams();
    const nextType = "type" in change ? change.type : type;
    const nextBuilding = "building" in change ? change.building : building;
    if (nextType) qs.set("type", nextType);
    if (nextBuilding) qs.set("building", nextBuilding);
    const q = qs.toString();
    return q ? `/corporate/leasing?${q}` : "/corporate/leasing";
  };

  const selected = allSpaces.find((s) => s.code === spaceCode);
  const options = allSpaces
    .filter((s) => s.status === "AVAILABLE")
    .map((s) => ({ id: s.id, label: `${s.code} · ${s.building.shortName}${s.floor ? ` ${s.floor}` : ""} · ${t("sqm", { value: s.areaSqm })}` }));

  return (
    <>
      <PageHero eyebrow={nav("corporateLeasing")} title={t("title")} description={t("intro")}>
        <TabsNav
          label={nav("corporateLeasing")}
          tabs={[
            { href: "/corporate", label: t("tabCorporate"), active: false },
            { href: "/corporate/leasing", label: t("tabLeasing"), active: true },
          ]}
        />
      </PageHero>

      <Section>
        <Container>
          <div className="mb-8 flex flex-col gap-4">
            <ChipGroup label={t("filterType")}>
              <Chip href={href({ type: "" })} active={!type}>
                {t("allTypes")}
              </Chip>
              {TYPES.map((s) => (
                <Chip key={s} href={href({ type: s })} active={type === s}>
                  {t(`types.${s}`)}
                </Chip>
              ))}
            </ChipGroup>
            <ChipGroup label={t("filterBuilding")}>
              <Chip href={href({ building: "" })} active={!building}>
                {t("allBuildings")}
              </Chip>
              {buildings.map((b) => (
                <Chip key={b.code} href={href({ building: b.code })} active={building === b.code}>
                  {b.shortName}
                </Chip>
              ))}
            </ChipGroup>
          </div>

          {spaces.length ? (
            <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {spaces.map((space) => (
                <li key={space.id}>
                  <SpaceCardView space={space} t={t} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Building2 className="size-6" aria-hidden />} title={t("emptyTitle")} body={t("emptyBody")} />
          )}
        </Container>
      </Section>

      <Section tone="alt" id="enquire" className="scroll-mt-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
            <SectionHeading as="h2" title={t("formTitle")} description={t("formIntro")} className="lg:mb-0" />
            <div className="rounded-card border border-line bg-background p-6 sm:p-8">
              <LeasingForm spaces={options} defaultSpaceId={selected?.status === "AVAILABLE" ? selected.id : undefined} />
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

function SpaceCardView({ space, t }: { space: SpaceCard; t: Awaited<ReturnType<typeof getTranslations<"Leasing">>> }) {
  const reserved = space.status === "RESERVED";
  const floor = space.floor ? ` · ${space.floor}` : "";

  return (
    <article className="flex h-full flex-col rounded-card border border-line bg-surface p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="teal">{t(`types.${space.spaceType}`)}</Badge>
        <Badge tone="ocean">
          {space.building.shortName}
          {floor}
        </Badge>
        <Badge tone={reserved ? "amber" : "emerald"}>{reserved ? t("reserved") : t("available")}</Badge>
      </div>
      <h3 className="mt-4 text-xl font-bold tracking-tight">{space.code}</h3>

      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <dt className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
            <Ruler className="size-3.5" aria-hidden />
            {t("area")}
          </dt>
          <dd className="mt-0.5 text-lg font-semibold">{t("sqm", { value: space.areaSqm })}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{t("rate")}</dt>
          <dd className="mt-0.5 text-lg font-semibold">{t("perMonth", { amount: formatUsd(space.monthlyRateUsd) })}</dd>
          <dd className="text-xs text-muted">
            {formatUsd(space.ratePerSqmUsd)} / {t("ratePerSqm")}
          </dd>
        </div>
      </dl>

      {space.description ? <p className="mt-4 text-sm text-muted">{space.description}</p> : null}
      {space.amenities.length ? (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t("amenities")}>
          {space.amenities.map((a) => (
            <li key={a}>
              <Badge>{a}</Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        <Link href={`/corporate/leasing?space=${encodeURIComponent(space.code)}#enquire`} className={buttonVariants({ size: "sm" })}>
          {t("enquire")}
        </Link>
        {space.floorplanPdfUrl ? (
          <a href={space.floorplanPdfUrl} download className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Download className="size-4" aria-hidden />
            {t("floorplan")}
          </a>
        ) : null}
      </div>
    </article>
  );
}
