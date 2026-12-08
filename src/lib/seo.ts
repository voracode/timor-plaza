import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { locales, defaultLocale } from "@/i18n/routing";

/** `/en/stores`, `/tet/stores`, … for one page, plus x-default → English. */
export function languageAlternates(path: string): Record<string, string> {
  const suffix = path === "/" ? "" : path;
  return {
    ...Object.fromEntries(locales.map((l) => [l, `/${l}${suffix}`])),
    "x-default": `/${defaultLocale}${suffix}`,
  };
}

const OG_LOCALE: Record<string, string> = {
  en: "en_US",
  tet: "pt_TL",
  pt: "pt_PT",
  id: "id_ID",
  ms: "ms_MY",
  fil: "fil_PH",
  km: "km_KH",
  my: "my_MM",
  th: "th_TH",
  lo: "lo_LA",
  vi: "vi_VN",
  ko: "ko_KR",
  ja: "ja_JP",
};

export interface PageMeta {
  locale: string;
  /** Locale-less path, e.g. "/stores/burger-king". */
  path: string;
  /** A plain title (gets the "| Timor Plaza" template) or `{ absolute }` to bypass the template. */
  title: string | { absolute: string };
  description?: string | null;
  image?: string | null;
  /** Keep a page out of search results (e.g. filtered or paginated views). */
  noindex?: boolean;
  type?: "website" | "article";
}

/** Title, description, canonical, hreflang and Open Graph for a public page. */
export function pageMetadata({ locale, path, title, description, image, noindex, type = "website" }: PageMeta): Metadata {
  const desc = description?.replace(/\s+/g, " ").trim().slice(0, 200) || undefined;
  const url = `/${locale}${path === "/" ? "" : path}`;
  const ogTitle = typeof title === "string" ? title : title.absolute;
  return {
    title,
    description: desc,
    alternates: { canonical: url, languages: languageAlternates(path) },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type,
      title: ogTitle,
      description: desc,
      url,
      siteName: `${siteConfig.name} — ${siteConfig.tagline}`,
      locale: OG_LOCALE[locale] ?? "en_US",
      images: image ? [{ url: image }] : undefined,
    },
  };
}

/** Absolute URL for JSON-LD and sitemaps. */
export function absoluteUrl(path: string): string {
  return new URL(path, siteConfig.url).toString();
}
