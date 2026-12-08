import { defineRouting } from "next-intl/routing";

/**
 * Site languages, in the order the language menu shows them. Content tables only keep
 * columns for en / tet / pt / id (see lib/localized.ts); every other language shows the
 * English database content, while all interface copy is translated in messages/<locale>/.
 */
export const locales = ["en", "tet", "pt", "id", "ms", "fil", "km", "my", "th", "lo", "vi", "ko", "ja"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const routing = defineRouting({
  locales,
  defaultLocale,
  // Always show the prefix: /en, /tet, /pt, /id, /ms, …
  localePrefix: "always",
});

/** Native names, shown in the language menu. */
export const localeLabels: Record<Locale, string> = {
  en: "English",
  tet: "Tetun",
  pt: "Português",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  fil: "Filipino",
  km: "ភាសាខ្មែរ",
  my: "မြန်မာဘာသာ",
  th: "ภาษาไทย",
  lo: "ພາສາລາວ",
  vi: "Tiếng Việt",
  ko: "한국어",
  ja: "日本語",
};

/** ISO 3166 country whose flag represents each language in the menu. */
export const localeFlags: Record<Locale, "GB" | "TL" | "PT" | "ID" | "MY" | "PH" | "KH" | "MM" | "TH" | "LA" | "VN" | "KR" | "JP"> = {
  en: "GB",
  tet: "TL",
  pt: "PT",
  id: "ID",
  ms: "MY",
  fil: "PH",
  km: "KH",
  my: "MM",
  th: "TH",
  lo: "LA",
  vi: "VN",
  ko: "KR",
  ja: "JP",
};
