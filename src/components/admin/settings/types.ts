import type { z } from "zod";
import type { SETTING_SCHEMAS } from "@/lib/validation/admin";

export type Value<K extends keyof typeof SETTING_SCHEMAS> = z.infer<(typeof SETTING_SCHEMAS)[K]>;

export type ContactSetting = Value<"contact">;
export type AddressSetting = Value<"address">;
export type SocialSetting = Value<"social">;
export type HeroSetting = Value<"hero">;
export type NotificationsSetting = Value<"notifications">;
export type OpeningHoursSetting = Value<"openingHours">;
export type VideosSetting = Value<"videos">;

/** Where a setting came from, so the card can say "using defaults" or "last saved …". */
export interface SettingMeta {
  /** A row exists in the database. */
  stored: boolean;
  /** The row exists but no longer passes validation (defaults are shown instead). */
  valid: boolean;
  /** ISO instant of the last save, or null. */
  updatedAt: string | null;
}
