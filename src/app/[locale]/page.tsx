import { Phone, MessageCircle } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LogoMark } from "@/components/brand/logo-mark";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { siteConfig, whatsappLink } from "@/config/site";
import { routing } from "@/i18n/routing";

/**
 * Phase 1 shell: proves i18n, theming and the brand tokens end to end.
 * The full homepage (hero carousel, unified search, live counters) is Phase 3.
 */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const brand = await getTranslations("Brand");
  const home = await getTranslations("Home");
  const contact = await getTranslations("Contact");
  const footer = await getTranslations("Footer");

  const pillars = [
    { key: "food", accent: "border-crimson" },
    { key: "fun", accent: "border-amber" },
    { key: "business", accent: "border-ocean" },
  ] as const;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-12 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <LogoMark title={brand("logoAlt")} />
          <div className="leading-tight">
            <p className="text-lg font-bold tracking-wide uppercase">{brand("name")}</p>
            <p className="text-sm text-muted">{brand("tagline")}</p>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      <main className="flex flex-1 flex-col gap-12">
        <section className="flex flex-col gap-4">
          <p className="text-sm font-semibold tracking-wide text-teal-ink uppercase">
            {home("heroEyebrow")}
          </p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            {home("heroTitle")}
          </h1>
          <p className="max-w-2xl text-lg text-muted">{home("heroSubtitle")}</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {pillars.map(({ key, accent }) => (
            <article
              key={key}
              className={`rounded-card border border-line border-t-4 bg-surface p-5 ${accent}`}
            >
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                {home(`pillars.${key}.kicker`)}
              </p>
              <h2 className="mt-1 text-lg font-semibold">{home(`pillars.${key}.title`)}</h2>
              <p className="mt-2 text-sm text-muted">{home(`pillars.${key}.body`)}</p>
            </article>
          ))}
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <p className="font-medium">{contact("fasterResponse")}</p>
          <ul className="mt-3 flex flex-wrap gap-3 text-sm">
            <li>
              <a
                href={whatsappLink()}
                className="inline-flex items-center gap-2 rounded-full bg-emerald px-4 py-2 font-semibold text-slate-deep"
              >
                <MessageCircle className="size-4" aria-hidden />
                {contact("whatsappConcierge")}: {siteConfig.contact.whatsapp}
              </a>
            </li>
            <li>
              <a
                href={`tel:${siteConfig.contact.phoneE164}`}
                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 font-semibold"
              >
                <Phone className="size-4" aria-hidden />
                {contact("phone")}: {siteConfig.contact.phone}
              </a>
            </li>
          </ul>
        </section>
      </main>

      <footer className="border-t border-line pt-6 text-sm text-muted">
        <p>
          {footer("operatedBy", {
            operator: siteConfig.operator,
            group: siteConfig.operatorGroup,
          })}
        </p>
        <p>
          © {new Date().getFullYear()} {siteConfig.name}. {footer("rights")}
        </p>
      </footer>
    </div>
  );
}
