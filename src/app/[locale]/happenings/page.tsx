import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HAPPENING_TYPES, HappeningsView, type HappeningType } from "@/components/happenings/happenings-view";
import { getPageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/lib/seo";
import { listHappenings } from "@/server/public/happenings";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const typeFrom = (raw: string | string[] | undefined): HappeningType | undefined => {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (HAPPENING_TYPES as readonly string[]).includes(v ?? "") ? (v as HappeningType) : undefined;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Happenings" });
  return pageMetadata({ locale, path: "/happenings", title: t("title"), description: t("intro"), noindex: Boolean(typeFrom((await searchParams).type)) });
}

export default async function HappeningsPage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const type = typeFrom((await searchParams).type);
  return <HappeningsView items={await listHappenings(locale)} type={type} now={new Date()} />;
}
