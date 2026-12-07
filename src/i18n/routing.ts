import { defineRouting } from "next-intl/routing";

export const locales = ["en", "tet", "pt", "id"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const routing = defineRouting({
  locales,
  defaultLocale,
  // Always show the prefix: /en, /tet, /pt, /id
  localePrefix: "always",
});

/** Native names, shown in the language switcher. */
export const localeLabels: Record<Locale, string> = {
  en: "English",
  tet: "Tetun",
  pt: "Português",
  id: "Bahasa Indonesia",
};
