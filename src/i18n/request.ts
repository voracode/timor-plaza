import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";
import { DILI_TIME_ZONE } from "@/lib/format";

/** Message files per language, in messages/<locale>/<name>.json. */
export const MESSAGE_FILES = ["core", "home", "happenings", "about"] as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const parts = await Promise.all(
    MESSAGE_FILES.map(async (file) => (await import(`../../messages/${locale}/${file}.json`)).default),
  );

  return {
    locale,
    messages: Object.assign({}, ...parts),
    // Every date/time rendered through next-intl is shown in Dili time.
    timeZone: DILI_TIME_ZONE,
  };
});
