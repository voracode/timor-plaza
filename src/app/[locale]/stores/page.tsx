import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DirectoryView } from "@/components/directory/directory-view";
import { PageHero } from "@/components/ui/layout";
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
  // Filtered views are for visitors, not for the index: only the unfiltered directory is canonical.
  return pageMetadata({ locale, path: "/stores", title: t("storesTitle"), description: t("storesIntro"), noindex: filtered });
}

export default async function StoresPage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const t = await getTranslations("Directory");

  return (
    <>
      <PageHero eyebrow="Timor Plaza" title={t("storesTitle")} description={t("storesIntro")} />
      <DirectoryView scope="stores" basePath="/stores" locale={locale} searchParams={await searchParams} />
    </>
  );
}
