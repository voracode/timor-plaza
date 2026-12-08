import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Timeline } from "@/components/about/timeline";
import { TenantLogo } from "@/components/directory/tenant-logo";
import { VideoEmbed } from "@/components/media/video-embed";
import { JsonLd } from "@/components/seo/json-ld";
import { Container, MarkPattern, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { scopeOfTenant } from "@/lib/tenant-scope";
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

export default async function AboutPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const [t, nav, dir] = await Promise.all([getTranslations("About"), getTranslations("Nav"), getTranslations("Directory")]);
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

      <Section>
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("groupTitle")}</h2>
              <p className="mt-4 text-lg text-muted text-pretty">{t("groupBody")}</p>
            </div>
            <VideoEmbed videoId={settings.videos.aboutYoutubeId} title={t("videoTitle")} playLabel={nav("about")} watchLabel={t("videoTitle")} />
          </div>
        </Container>
      </Section>

      <Section tone="alt">
        <Container>
          <SectionHeading as="h2" title={t("timelineTitle")} description={t("timelineIntro")} />
          <Timeline entries={entries} label={t("timelineTitle")} />
        </Container>
      </Section>

      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("cbdTitle")}</h2>
              <p className="mt-4 text-lg text-muted text-pretty">{t("cbdBody")}</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {buildings.map((b) => (
                  <li key={b.code}>
                    <Link
                      href={`/stores?building=${b.code}`}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-line/60"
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
        <Section tone="alt">
          <Container>
            <SectionHeading as="h2" title={t("anchorsTitle")} description={t("anchorsBody")} />
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {anchors.map((a) => (
                <li key={a.id}>
                  <Link href={scopeOfTenant(a.tenantType) === "corporate" ? `/corporate/${a.slug}` : `/stores/${a.slug}`} className="group block text-center" title={a.name}>
                    <TenantLogo name={a.name} logoUrl={a.logoUrl} className="transition group-hover:shadow-md" />
                    <span className="mt-2 block truncate text-xs font-medium text-muted group-hover:text-foreground">{a.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      <Section>
        <Container>
          <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{t("operatorTitle")}</p>
          <p className="mt-2 text-xl font-bold">{settings.address.operator}</p>
          <p className="text-muted">{settings.address.group}</p>
        </Container>
      </Section>
    </>
  );
}
