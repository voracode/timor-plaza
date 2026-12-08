import { Clock, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FacebookIcon, InstagramIcon } from "@/components/brand/social-icons";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Container, PageHero } from "@/components/ui/layout";
import { DAY_KEYS, getDiliParts, type DayKey } from "@/lib/format";
import { absoluteUrl } from "@/lib/seo";
import { scopeOfTenant } from "@/lib/tenant-scope";
import { cn } from "@/lib/utils";
import type { TenantDetail } from "@/server/public/types";
import { OpenBadge } from "./open-badge";
import { TenantCard, placementTag } from "./tenant-card";
import { TenantLogo } from "./tenant-logo";

const SCHEMA_TYPE: Record<string, string> = {
  DINING: "Restaurant",
  BANK_ATM: "BankOrCreditUnion",
  EMBASSY: "Embassy",
  CORPORATE: "Organization",
  RETAIL: "Store",
  HOTEL_VENUE: "LocalBusiness",
};

// Monday first, as people read a week.
const WEEK: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export async function TenantDetailView({ tenant, scope, locale, path }: { tenant: TenantDetail; scope: "stores" | "corporate"; locale: string; path: string }) {
  const [t, common] = await Promise.all([getTranslations("Directory"), getTranslations("Common")]);
  const tag = placementTag(tenant);
  const todayKey = DAY_KEYS[getDiliParts(new Date()).weekday]!;
  const hours = tenant.openingHours;

  const waDigits = tenant.whatsapp?.replace(/\D/g, "");
  const contacts = [
    tenant.phone ? { icon: Phone, label: common("phone"), text: tenant.phone, href: `tel:${tenant.phone.replace(/[^\d+]/g, "")}` } : null,
    waDigits ? { icon: MessageCircle, label: common("whatsapp"), text: tenant.whatsapp!, href: `https://wa.me/${waDigits}` } : null,
    tenant.email ? { icon: Mail, label: common("email"), text: tenant.email, href: `mailto:${tenant.email}` } : null,
    tenant.website ? { icon: Globe, label: common("website"), text: t("visitWebsite"), href: tenant.website } : null,
    tenant.instagram ? { icon: InstagramIcon, label: "Instagram", text: `@${tenant.instagram}`, href: `https://www.instagram.com/${tenant.instagram}` } : null,
    tenant.facebook ? { icon: FacebookIcon, label: "Facebook", text: tenant.facebook, href: `https://www.facebook.com/${tenant.facebook}` } : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null);

  const backPath = scope === "corporate" ? "/corporate" : "/stores";

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": SCHEMA_TYPE[tenant.tenantType] ?? "LocalBusiness",
          name: tenant.name,
          legalName: tenant.legalName ?? undefined,
          description: tenant.description ?? undefined,
          url: absoluteUrl(`/${locale}${path}`),
          image: tenant.logoUrl ? absoluteUrl(tenant.logoUrl) : undefined,
          telephone: tenant.phone ?? undefined,
          email: tenant.email ?? undefined,
          address: { "@type": "PostalAddress", streetAddress: "Rua Presidente Nicolau Lobato, Comoro", addressLocality: "Dili", addressCountry: "TL" },
          parentOrganization: { "@type": "ShoppingCenter", name: "Timor Plaza" },
        }}
      />

      <PageHero
        photo={scope === "corporate" ? "hotel" : "mall"}
        back={{ href: backPath, label: scope === "corporate" ? t("backCorporate") : t("backStores") }}
        eyebrow={tenant.category?.name}
        title={tenant.name}
        description={tenant.legalName && tenant.legalName !== tenant.name ? tenant.legalName : undefined}
        emblem={
          <div className="rounded-3xl bg-white p-2 shadow-2xl">
            <TenantLogo name={tenant.name} logoUrl={tenant.logoUrl} ratio="1/1" priority className="w-40 rounded-2xl xl:w-48" />
          </div>
        }
      >
        {tag || tenant.isFeatured ? (
          <div className="flex flex-wrap items-center gap-2">
            {tag ? <Badge className="bg-white/15 text-white">{tag}</Badge> : null}
            {tenant.isFeatured ? <Badge className="bg-amber text-slate-deep">{common("featured")}</Badge> : null}
          </div>
        ) : null}
      </PageHero>

      <Container className="py-12">
        <div>
          {/* the logo sits in the banner on desktop; on phones it leads the page body */}
          <div className="mb-6 w-36 lg:hidden">
            <TenantLogo name={tenant.name} logoUrl={tenant.logoUrl} ratio="1/1" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <OpenBadge hours={hours} withTime />
            </div>
            {tenant.description ? <p className="mt-5 max-w-2xl text-lg text-pretty whitespace-pre-line">{tenant.description}</p> : null}

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <section aria-labelledby="loc" className="rounded-card border border-line bg-surface p-5">
                <h2 id="loc" className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
                  <MapPin className="size-4" aria-hidden />
                  {t("location")}
                </h2>
                <dl className="space-y-1.5 text-sm">
                  {tenant.building ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">{t("filterBuilding")}</dt>
                      <dd className="font-medium">{tenant.building.name}</dd>
                    </div>
                  ) : null}
                  {tenant.floor ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">{t("filterFloor")}</dt>
                      <dd className="font-medium">{tenant.floor}</dd>
                    </div>
                  ) : null}
                  {tenant.unitNumber ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">{t("unitLabel")}</dt>
                      <dd className="font-medium">{tenant.unitNumber}</dd>
                    </div>
                  ) : null}
                  {!tenant.building && !tenant.floor && !tenant.unitNumber ? (
                    <p className="text-muted">Timor Plaza, Dili</p>
                  ) : null}
                </dl>
              </section>

              {contacts.length ? (
                <section aria-labelledby="contact" className="rounded-card border border-line bg-surface p-5">
                  <h2 id="contact" className="mb-3 text-sm font-semibold tracking-wide uppercase">
                    {t("contact")}
                  </h2>
                  <ul className="space-y-2 text-sm">
                    {contacts.map(({ icon: Icon, label, text, href }) => (
                      <li key={label}>
                        <a
                          href={href}
                          {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                          className="flex items-center gap-2.5 font-medium text-ocean-ink hover:underline"
                        >
                          <Icon className="size-4 shrink-0" aria-hidden />
                          <span className="sr-only">{label}: </span>
                          {text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section aria-labelledby="hours" className="rounded-card border border-line bg-surface p-5 md:col-span-2">
                <h2 id="hours" className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
                  <Clock className="size-4" aria-hidden />
                  {t("hours")}
                </h2>
                {hours ? (
                  <dl className="grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
                    {WEEK.map((day) => {
                      const ranges = hours[day] ?? [];
                      return (
                        <div key={day} className={cn("flex justify-between gap-4 rounded-lg px-2 py-1", day === todayKey && "bg-line/60 font-semibold")}>
                          <dt>{t(`days.${day}`)}</dt>
                          <dd className="text-muted tabular-nums">
                            {ranges.length ? ranges.map((r) => `${r.open}–${r.close}`).join(", ") : t("dayClosed")}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <p className="text-sm text-muted">{t("hoursUnknown")}</p>
                )}
              </section>
            </div>
          </div>
        </div>

        {tenant.related.length ? (
          <section className="mt-16" aria-labelledby="related">
            <h2 id="related" className="mb-5 text-xl font-bold tracking-tight">
              {t("related")}
            </h2>
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              {tenant.related.map((r) => (
                <li key={r.id}>
                  <TenantCard tenant={r} scope={scopeOfTenant(r.tenantType)} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </Container>
    </>
  );
}
