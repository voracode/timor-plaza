import type { routing } from "@/i18n/routing";
import type about from "../messages/en/about.json";
import type core from "../messages/en/core.json";
import type happenings from "../messages/en/happenings.json";
import type home from "../messages/en/home.json";

// Type-safe `useTranslations` keys and locales (English is the source of truth).
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof core & typeof home & typeof happenings & typeof about;
  }
}
