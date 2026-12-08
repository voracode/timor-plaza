import { CalendarX } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HappeningCard } from "@/components/happenings/happening-card";
import { Container, EmptyState, PageHero, Section } from "@/components/ui/layout";
import { TabsNav } from "@/components/ui/tabs-nav";
import { getPageLocale } from "@/i18n/page-locale";
import { timingOf } from "@/lib/happening-timing";
import { pageMetadata } from "@/lib/seo";
import { listHappenings } from "@/server/public/happenings";
import type { HappeningCard as Happening } from "@/server/public/types";

export const dynamic = "force-dynamic";

const TYPES = ["EVENT", "PROMO", "NEWS"] as const;
type HappeningType = (typeof TYPES)[number];

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const typeFrom = (raw: string | string[] | undefined): HappeningType | undefined => {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (TYPES as readonly string[]).includes(v ?? "") ? (v as HappeningType) : undefined;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Happenings" });
  return pageMetadata({ locale, path: "/happenings", title: t("title"), description: t("intro"), noindex: Boolean(typeFrom((await searchParams).type)) });
}

/** Live first, then what starts soonest, then everything else newest-first. */
function order(items: Happening[], now: Date): Happening[] {
  const rank = (h: Happening) => {
    const t = timingOf(h, now);
    return t.live ? 0 : t.upcoming && t.start ? 1 : 2;
  };
  return [...items].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 1) return (timingOf(a, now).start?.getTime() ?? 0) - (timingOf(b, now).start?.getTime() ?? 0);
    return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
  });
}

export default async function HappeningsPage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const type = typeFrom((await searchParams).type);
  const t = await getTranslations("Happenings");

  const now = new Date();
  // The cached list can be a few minutes old, so expiry is re-checked against the current time.
  const items = order(
    (await listHappenings(locale, type)).filter((h) => !h.expiresAt || new Date(h.expiresAt) > now),
    now,
  );

  return (
    <>
      <PageHero photo="market" eyebrow="Timor Plaza" title={t("title")} description={t("intro")}>
        <TabsNav
          label={t("title")}
          tabs={[
            { href: "/happenings", label: t("tabs.all"), active: !type },
            ...TYPES.map((x) => ({ href: `/happenings?type=${x}`, label: t(`tabs.${x}`), active: type === x })),
            { href: "/happenings/cinema", label: t("tabs.cinema"), active: false },
          ]}
        />
      </PageHero>

      <Section>
        <Container>
          {items.length ? (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <li key={item.id}>
                  <HappeningCard item={item} now={now} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CalendarX className="size-6" aria-hidden />} title={t("noItems")} body={t("noItemsHint")} />
          )}
          <p className="mt-8 text-xs text-muted">{t("timesDili")}</p>
        </Container>
      </Section>
    </>
  );
}
