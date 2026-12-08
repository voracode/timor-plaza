import { BedDouble, Briefcase, Building2, Palmtree, ShoppingBag, Sparkles, Store } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Timeline } from "@/components/about/timeline";
import { TenantLogo } from "@/components/directory/tenant-logo";
import { VideoEmbed } from "@/components/media/video-embed";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Container, MarkPattern, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { Marquee } from "@/components/ui/marquee";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { scopeOfTenant } from "@/lib/tenant-scope";
import { cn } from "@/lib/utils";
import { ANCHOR_SLUGS } from "@/server/public/anchors";
import { listBuildingSummaries } from "@/server/public/leasing";
import { getPublicSettings } from "@/server/public/settings";
import { listTenantsBySlugs } from "@/server/public/tenants";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "About" });
  return pageMetadata({ locale, path: "/about", title: t("title"), description: t("intro") });
}

const TIMELINE_KEYS = ["founded", "darwin", "homemaker", "opening", "centre", "cbd"] as const;
const MILESTONES = ["founded", "homemaker", "opening"] as const;
/** The kinds of building the copy says Dili Development intends to add; one logo-mark colour each. */
const NEXT_ITEMS = [
  { key: "retail", icon: Store, tile: "bg-mark-orange text-white" },
  { key: "accommodation", icon: BedDouble, tile: "bg-mark-green text-white" },
  { key: "office", icon: Briefcase, tile: "bg-mark-blue text-white" },
  { key: "tourism", icon: Palmtree, tile: "bg-mark-yellow text-slate-deep" },
] as const;

export default async function AboutPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const [t, nav, dir, home] = await Promise.all([getTranslations("About"), getTranslations("Nav"), getTranslations("Directory"), getTranslations("Home")]);
  const [settings, anchors, buildings] = await Promise.all([
    getPublicSettings(),
    listTenantsBySlugs([...ANCHOR_SLUGS], locale),
    listBuildingSummaries(),
  ]);

  const entries = TIMELINE_KEYS.map((key) => ({
    id: key,
    year: t(`timeline.${key}.year`),
    title: t(`timeline.${key}.title`),
    body: t(`timeline.${key}.body`),
  }));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ShoppingCenter",
          name: "Timor Plaza — Dili Central",
          url: absoluteUrl(`/${locale}`),
          description: t("intro"),
          address: { "@type": "PostalAddress", streetAddress: `${settings.address.street}, ${settings.address.district}`, addressLocality: settings.address.city, addressCountry: "TL" },
          telephone: settings.contact.phone,
          parentOrganization: { "@type": "Organization", name: settings.address.operator },
        }}
      />

      <PageHero photo="market" eyebrow={nav("about")} title={t("title")} description={t("intro")} />

      {/* the Jape Group: story, three milestones and the group's own film */}
      <Section className="py-16 sm:py-24">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="reveal">
              <SectionHeading title={t("groupTitle")} className="mb-5" />
              <p className="text-lg text-muted text-pretty">{t("groupBody")}</p>
              <p className="mt-4 text-lg text-muted text-pretty">{t("groupSpecialism")}</p>
              <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-line pt-6">
                {MILESTONES.map((key, i) => (
                  <div key={key}>
                    <dt className="font-display text-3xl leading-none font-bold sm:text-4xl">{t(`timeline.${key}.year`).replace(/^\D+\s/, "")}</dt>
                    <dd className="mt-2 flex items-start gap-2 text-sm font-semibold text-muted">
                      <span className={cn("mt-1 size-2.5 shrink-0", ["bg-mark-red", "bg-mark-yellow", "bg-mark-blue"][i])} aria-hidden />
                      {t(`timeline.${key}.title`)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="reveal relative isolate">
              <div className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rounded-3xl bg-gradient-to-br from-mark-orange to-mark-red sm:translate-x-4 sm:translate-y-4" aria-hidden />
              <VideoEmbed videoId={settings.videos.aboutYoutubeId} title={t("videoTitle")} playLabel={nav("about")} watchLabel={t("videoTitle")} />
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="alt" className="py-16 sm:py-24">
        <Container>
          <SectionHeading as="h2" title={t("timelineTitle")} description={t("timelineIntro")} size="xl" className="reveal mb-12" />
          <Timeline entries={entries} label={t("timelineTitle")} />
        </Container>
      </Section>

      {/* "the place to be": five reasons as a varied bento */}
      <Section className="py-16 sm:py-24">
        <Container>
          <SectionHeading eyebrow={t("place.eyebrow")} title={t("place.title")} description={t("place.intro")} size="xl" className="reveal mb-10 sm:mb-14" />
          <div className="grid gap-4 lg:grid-cols-6 lg:gap-5">
            <PlaceTile className="min-h-[22rem] lg:col-span-3" icon={ShoppingBag} title={t("place.mall.title")} body={t("place.mall.body")} photo={PHOTOS.mall} />
            <PlaceTile className="min-h-[22rem] lg:col-span-3" icon={BedDouble} title={t("place.hotel.title")} body={t("place.hotel.body")} photo={PHOTOS.hotel} />
            <PlaceTile className="min-h-[24rem] bg-slate-deep lg:col-span-2" icon={Briefcase} title={t("place.offices.title")} body={t("place.offices.body")} accent="text-sky-300" />
            <PlaceTile className="min-h-[24rem] bg-gradient-to-br from-[#d9263b] to-[#e8650c] lg:col-span-2" icon={Store} title={t("place.retail.title")} body={t("place.retail.body")} accent="text-white/85" />
            <PlaceTile className="min-h-[24rem] lg:col-span-2" icon={Sparkles} title={t("place.lifestyle.title")} body={t("place.lifestyle.body")} photo={PHOTOS.market} />
          </div>
        </Container>
      </Section>

      <Section tone="alt" className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div className="reveal">
              <SectionHeading as="h2" title={t("cbdTitle")} description={t("cbdBody")} className="mb-6" />
              <ul className="flex flex-wrap gap-2">
                {buildings.map((b) => (
                  <li key={b.code}>
                    <Link
                      href={`/stores?building=${b.code}`}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold transition-colors hover:bg-line/60"
                    >
                      {b.name}
                      <span className="text-xs font-normal text-muted">{dir("tenantsCount", { count: b.tenantCount })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="hidden justify-center lg:flex" aria-hidden>
              <MarkPattern className="size-72" />
            </div>
          </div>
        </Container>
      </Section>

      {anchors.length ? (
        <section className="overflow-hidden py-14 sm:py-20" aria-labelledby="anchors-title">
          <Container>
            <div className="reveal mb-8 max-w-2xl">
              <h2 id="anchors-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {t("anchorsTitle")}
              </h2>
              <p className="mt-2 text-muted">{t("anchorsBody")}</p>
            </div>
          </Container>
          <Marquee duration={50}>
            {anchors.map((a) => (
              <Link
                key={a.id}
                href={scopeOfTenant(a.tenantType) === "corporate" ? `/corporate/${a.slug}` : `/stores/${a.slug}`}
                className="group mx-3 block w-44 shrink-0 sm:w-52"
                title={a.name}
              >
                <TenantLogo name={a.name} logoUrl={a.logoUrl} className="transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lg" />
                <span className="mt-2 block truncate text-center text-xs font-semibold text-muted group-hover:text-foreground">{a.name}</span>
              </Link>
            ))}
          </Marquee>
        </section>
      ) : null}

      {/* what comes next + who operates it */}
      <section className="relative isolate -mb-16 overflow-hidden bg-slate-deep text-white">
        <Image src={PHOTOS.mall.src} alt="" fill sizes="100vw" quality={75} className="-z-20 object-cover" style={{ objectPosition: "50% 30%" }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/90 to-slate-deep/50 max-lg:to-slate-deep/75" aria-hidden />
        <Container className="relative py-20 sm:py-28">
          {/* the four kinds of building named in the copy, as a glass panel on the right (desktop) */}
          <aside className="absolute top-[44%] right-8 hidden w-80 -translate-y-1/2 rounded-3xl border border-white/20 bg-slate-deep/60 p-7 shadow-2xl backdrop-blur-xl lg:block xl:w-96 xl:p-8">
            <p className="text-xs font-bold tracking-[0.16em] text-slate-300 uppercase">{t("next.itemsTitle")}</p>
            <ul className="mt-4 space-y-2">
              {NEXT_ITEMS.map(({ key, icon: Icon, tile }, i) => (
                <li key={key} className="flex items-center gap-4 rounded-2xl bg-white/5 px-4 py-3.5">
                  <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tile)}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex-1 text-lg font-semibold">{t(`next.items.${key}`)}</span>
                  <span className="font-display text-2xl font-bold text-white/30 tabular-nums" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
          <div className="reveal max-w-3xl">
            <Building2 className="mb-6 size-10 text-amber" aria-hidden />
            <h2 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">{t("next.title")}</h2>
            <p className="mt-6 max-w-2xl text-lg text-slate-200 text-pretty">{t("next.body")}</p>
            <Link href="/corporate/leasing" className={cn(buttonVariants({ variant: "hero", size: "lg" }), "mt-9 h-14 px-9 text-base")}>
              {home("leaseCta")}
            </Link>
          </div>
          <div className="mt-14 border-t border-white/15 pt-6">
            <p className="text-xs font-semibold tracking-[0.14em] text-slate-300 uppercase">{t("operatorTitle")}</p>
            <p className="mt-2 text-xl font-bold">{settings.address.operator}</p>
            <p className="text-slate-300">{settings.address.group}</p>
          </div>
        </Container>
      </section>
    </>
  );
}

function PlaceTile({
  icon: Icon,
  title,
  body,
  photo,
  accent = "text-amber",
  className,
}: {
  icon: typeof Store;
  title: string;
  body: string;
  photo?: { src: string; position: string };
  accent?: string;
  className?: string;
}) {
  return (
    <article className={cn("reveal relative isolate flex flex-col justify-end overflow-hidden rounded-[1.75rem] p-7 text-white sm:p-9", className)}>
      {photo ? (
        <>
          <Image src={photo.src} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="-z-20 object-cover" style={{ objectPosition: photo.position }} />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-deep via-slate-deep/65 to-slate-deep/15" aria-hidden />
        </>
      ) : null}
      <Icon className={cn("mb-5 size-9", accent)} aria-hidden />
      <h3 className="font-display text-2xl leading-tight font-bold text-balance sm:text-3xl">{title}</h3>
      <p className="mt-3 text-base text-slate-100/90 text-pretty">{body}</p>
    </article>
  );
}
