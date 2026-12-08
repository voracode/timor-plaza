import { siteConfig } from "../../src/config/site";

/**
 * Initial `SiteSetting` rows. Admins edit these in Admin → Settings;
 * `valueJson` is free-form per key.
 */
export const siteSettings: { key: string; valueJson: unknown }[] = [
  {
    key: "contact",
    valueJson: {
      phone: siteConfig.contact.phone,
      whatsapp: siteConfig.contact.whatsapp,
      hrEmail: siteConfig.contact.hrEmail,
    },
  },
  {
    key: "address",
    valueJson: {
      ...siteConfig.address,
      operator: siteConfig.operator,
      group: siteConfig.operatorGroup,
      // Map links are built from the street address. Set `lat` / `lng` here
      // once surveyed coordinates are confirmed to switch to a pinned map.
      lat: null,
      lng: null,
    },
  },
  {
    key: "social",
    valueJson: {
      facebook: { handle: siteConfig.social.facebook.handle, label: siteConfig.social.facebook.label },
      instagram: siteConfig.social.instagram.map((i) => i.handle),
      youtube: siteConfig.social.youtube.map((y) => y.label),
    },
  },
  {
    key: "localization",
    valueJson: {
      defaultLocale: "en",
      locales: ["en", "tet", "pt", "id", "ms", "fil", "km", "my", "th", "lo", "vi", "ko", "ja"],
      timeZone: siteConfig.timeZone,
      currency: siteConfig.currency,
    },
  },
  // Not on the old site: set in Admin → Settings once confirmed.
  { key: "openingHours", valueJson: { mall: null } },
  // About video: the Jape Group film supplied by the client (https://youtu.be/kUYY_8819J4). Careers video: not supplied yet.
  { key: "videos", valueJson: { aboutYoutubeId: "kUYY_8819J4", careersYoutubeId: null } },
  {
    key: "hero",
    valueJson: {
      slides: [{ kind: "event", slug: "saturday-night-market" }],
      autoplayMs: 7000,
    },
  },
  {
    key: "notifications",
    valueJson: {
      emailEnabled: true,
      telegramEnabled: false,
      hrEmail: siteConfig.contact.hrEmail,
    },
  },
];
