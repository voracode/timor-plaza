import type { z } from "zod";
import { siteConfig } from "@/config/site";
import { SETTING_SCHEMAS, type SettingKey } from "@/lib/validation/admin";
import type { SettingMeta, Value } from "./types";

/** A row as `listSettings()` returns it. */
export interface StoredSetting {
  key: string;
  value: unknown;
  updatedAt: Date;
}

export interface Resolved<K extends SettingKey> {
  value: Value<K>;
  meta: SettingMeta;
}

/** What the public site falls back to when a setting is missing or invalid (mirrors `server/public/settings.ts`). */
const DEFAULTS: { [K in SettingKey]: Value<K> } = {
  contact: { phone: siteConfig.contact.phone, whatsapp: siteConfig.contact.whatsapp, hrEmail: siteConfig.contact.hrEmail },
  address: {
    street: siteConfig.address.street,
    district: siteConfig.address.district,
    city: siteConfig.address.city,
    country: siteConfig.address.country,
    landmark: siteConfig.address.landmark,
    operator: siteConfig.operator,
    group: siteConfig.operatorGroup,
    lat: null,
    lng: null,
  },
  social: {
    facebook: { handle: siteConfig.social.facebook.handle, label: siteConfig.social.facebook.label },
    instagram: siteConfig.social.instagram.map((i) => i.handle),
    youtube: siteConfig.social.youtube.map((y) => y.label),
  },
  hero: { slides: [{ kind: "event", slug: "saturday-night-market" }], autoplayMs: 7000 },
  notifications: { emailEnabled: true, telegramEnabled: false },
  openingHours: { mall: null },
  videos: { aboutYoutubeId: null, careersYoutubeId: null },
  localization: { defaultLocale: "en", locales: ["en"], timeZone: "Asia/Dili", currency: "USD" },
};

/** The stored value for `key` if it exists and passes its schema, else the defaults, with flags the card can explain. */
export function resolveSetting<K extends SettingKey>(key: K, rows: readonly StoredSetting[]): Resolved<K> {
  const row = rows.find((r) => r.key === key);
  if (!row) return { value: DEFAULTS[key], meta: { stored: false, valid: true, updatedAt: null } };

  const parsed = (SETTING_SCHEMAS[key] as z.ZodType).safeParse(row.value);
  if (!parsed.success) return { value: DEFAULTS[key], meta: { stored: true, valid: false, updatedAt: row.updatedAt.toISOString() } };
  return { value: parsed.data as Value<K>, meta: { stored: true, valid: true, updatedAt: row.updatedAt.toISOString() } };
}
