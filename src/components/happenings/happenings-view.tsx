import { ArrowRight, CalendarX, Clapperboard } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { HappeningCard, HappeningFeature, HappeningRow } from "@/components/happenings/happening-card";
import { buttonVariants } from "@/components/ui/button";
import { Container, EmptyState, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { TabsNav } from "@/components/ui/tabs-nav";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { timingOf } from "@/lib/happening-timing";
import type { HappeningCard as Happening } from "@/server/public/types";

export const HAPPENING_TYPES = ["EVENT", "PROMO", "NEWS"] as const;
export type HappeningType = (typeof HAPPENING_TYPES)[number];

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

/**
 * The Promos & Events page body. One list serves every tab, so each tab can show how many items it
 * holds; the lead story rides up over the banner, then poster cards, then news as editorial rows.
 */
export async function HappeningsView({ items: source, type, now }: { items: Happening[]; type?: HappeningType; now: Date }) {
  const t = await getTranslations("Happenings");

  // The cached list can be a few minutes old, so expiry is re-checked against the current time.
  const all = order(
    source.filter((h) => !h.expiresAt || new Date(h.expiresAt) > now),
    now,
  );
  const count = (x: HappeningType) => all.filter((h) => h.type === x).length;
  const items = type ? all.filter((h) => h.type === type) : all;

  // The lead story is the first event or promo (live ones are already first); news only leads when it is all there is.
  const featured = items.find((h) => h.type !== "NEWS") ?? items[0];
  const rest = items.filter((h) => h !== featured);
  const cards = rest.filter((h) => h.type !== "NEWS");
  const news = rest.filter((h) => h.type === "NEWS");

  return (
    <>
      <PageHero photo="market" eyebrow="Timor Plaza" title={t("title")} description={t("intro")}>
        <TabsNav
          label={t("title")}
          tabs={[
            { href: "/happenings", label: t("tabs.all"), active: !type, count: all.length },
            ...HAPPENING_TYPES.map((x) => ({ href: `/happenings?type=${x}`, label: t(`tabs.${x}`), active: type === x, count: count(x) })),
            { href: "/happenings/cinema", label: t("tabs.cinema"), active: false },
          ]}
        />
      </PageHero>

      {featured ? (
        <>
          {/* the lead card rides up over the banner's bottom edge */}
          <Section className="relative z-10 -mt-10 pt-0 pb-12 sm:-mt-14 sm:pb-16">
            <Container>
              <div className="reveal">
                <HappeningFeature item={featured} now={now} />
              </div>
            </Container>
          </Section>

          {cards.length ? (
            <Section className="pt-0">
              <Container>
                <SectionHeading eyebrow={t("moreEyebrow")} title={t("moreTitle")} />
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {cards.map((item) => (
                    <li key={item.id} className="reveal">
                      <HappeningCard item={item} now={now} />
                    </li>
                  ))}
                </ul>
              </Container>
            </Section>
          ) : null}

          {news.length ? (
            <Section tone="alt" className="py-14 sm:py-20">
              <Container>
                <SectionHeading eyebrow={t("types.NEWS")} title={t("latestNews")} />
                <ul className="grid gap-4 lg:grid-cols-2">
                  {news.map((item) => (
                    <li key={item.id} className="reveal">
                      <HappeningRow item={item} />
                    </li>
                  ))}
                </ul>
              </Container>
            </Section>
          ) : null}
        </>
      ) : (
        <Section>
          <Container>
            <EmptyState icon={<CalendarX className="size-6" aria-hidden />} title={t("noItems")} body={t("noItemsHint")} />
          </Container>
        </Section>
      )}

      <Container className="py-6">
        <p className="text-xs text-muted">{t("timesDili")}</p>
      </Container>

      {/* closing band: the other half of "what's on" */}
      <section className="relative isolate mt-12 -mb-16 overflow-hidden bg-slate-deep text-white sm:mt-16">
        <Image src={PHOTOS.mall.src} alt="" fill sizes="100vw" quality={70} className="-z-20 object-cover" style={{ objectPosition: PHOTOS.mall.position }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/90 to-slate-deep/60" aria-hidden />
        <Container className="flex flex-col items-start gap-6 py-16 sm:py-24 lg:flex-row lg:items-center lg:justify-between">
          <div className="reveal max-w-2xl">
            <Clapperboard className="mb-5 size-9 text-amber" aria-hidden />
            <h2 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl">{t("cinemaBandTitle")}</h2>
            <p className="mt-4 text-lg text-slate-200 text-pretty">{t("cinemaBandBody")}</p>
          </div>
          <Link href="/happenings/cinema" className={buttonVariants({ variant: "hero", size: "lg" })}>
            {t("tabs.cinema")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Container>
      </section>
    </>
  );
}
