import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DirectoryView } from "@/components/directory/directory-view";
import { PageHero } from "@/components/ui/layout";
import { TabsNav } from "@/components/ui/tabs-nav";
import { getPageLocale } from "@/i18n/page-locale";
import { hasActiveFilters, parseDirectoryParams } from "@/lib/directory-params";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Directory" });
  const filtered = hasActiveFilters(parseDirectoryParams(await searchParams));
  return pageMetadata({ locale, path: "/corporate", title: t("corporateTitle"), description: t("corporateIntro"), noindex: filtered });
}

export default async function CorporatePage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const [t, leasing, nav] = await Promise.all([getTranslations("Directory"), getTranslations("Leasing"), getTranslations("Nav")]);

  return (
    <>
      <PageHero eyebrow={nav("corporateLeasing")} title={t("corporateTitle")} description={t("corporateIntro")}>
        <TabsNav
          label={nav("corporateLeasing")}
          tabs={[
            { href: "/corporate", label: leasing("tabCorporate"), active: true },
            { href: "/corporate/leasing", label: leasing("tabLeasing"), active: false },
          ]}
        />
      </PageHero>
      <DirectoryView scope="corporate" basePath="/corporate" locale={locale} searchParams={await searchParams} />
    </>
  );
}
