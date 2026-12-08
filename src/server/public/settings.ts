import "server-only";
import type { z } from "zod";
import { siteConfig } from "@/config/site";
import { getDb } from "@/lib/db";
import type { OpeningHours } from "@/lib/format";
import { cachedQuery } from "@/lib/public-cache";
import { SETTING_SCHEMAS } from "@/lib/validation/admin";
import type { PublicSettings } from "./types";

/**
 * Site settings the public pages need. Each stored value is validated against
 * its own schema; a missing or invalid row silently falls back to the built-in
 * defaults from `siteConfig`, so a bad edit can never break the website.
 */
export const getPublicSettings = cachedQuery("settings", ["settings"], async (): Promise<PublicSettings> => {
  const rows = await getDb().siteSetting.findMany();
  const stored = new Map(rows.map((r) => [r.key, r.valueJson]));

  const read = <K extends keyof typeof SETTING_SCHEMAS>(key: K) => {
    const parsed = SETTING_SCHEMAS[key].safeParse(stored.get(key));
    return parsed.success ? (parsed.data as z.infer<(typeof SETTING_SCHEMAS)[K]>) : null;
  };

  const contact = read("contact");
  const address = read("address");
  const social = read("social");
  const hours = read("openingHours");
  const videos = read("videos");
  const hero = read("hero");

  return {
    contact: contact ?? {
      phone: siteConfig.contact.phone,
      whatsapp: siteConfig.contact.whatsapp,
      hrEmail: siteConfig.contact.hrEmail,
    },
    address: {
      street: address?.street ?? siteConfig.address.street,
      district: address?.district ?? siteConfig.address.district,
      city: address?.city ?? siteConfig.address.city,
      country: address?.country ?? siteConfig.address.country,
      landmark: address?.landmark ?? siteConfig.address.landmark,
      operator: address?.operator ?? siteConfig.operator,
      group: address?.group ?? siteConfig.operatorGroup,
    },
    social: social ?? {
      facebook: { handle: siteConfig.social.facebook.handle, label: siteConfig.social.facebook.label },
      instagram: siteConfig.social.instagram.map((i) => i.handle),
      youtube: siteConfig.social.youtube.map((y) => y.label),
    },
    openingHours: { mall: (hours?.mall ?? null) as OpeningHours | null },
    videos: videos ?? { aboutYoutubeId: null, careersYoutubeId: null },
    hero: hero ?? { slides: [{ kind: "event", slug: "saturday-night-market" }], autoplayMs: 7000 },
  };
});
