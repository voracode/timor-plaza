/**
 * Single source of truth for official contact, location and brand details.
 * The seed copies these into the `SiteSetting` table so admins can edit them
 * later; code that runs before the DB is available (metadata, JSON-LD
 * fallbacks) reads from here.
 */
export const siteConfig = {
  name: "Timor Plaza",
  tagline: "Dili Central",
  fullName: "Timor Plaza — Dili Central",
  operator: "Dili Development Company Lda.",
  operatorGroup: "The Jape Group of Companies",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://timorplaza.com",
  timeZone: "Asia/Dili",
  currency: "USD",

  address: {
    street: "Rua Presidente Nicolau Lobato",
    district: "Comoro",
    city: "Dili",
    country: "Timor-Leste",
    landmark: "Near Delta 2 / Delta 3",
  },

  contact: {
    phone: "+670 331 6688",
    phoneE164: "+6703316688",
    whatsapp: "+670 7773 8074",
    whatsappE164: "+67077738074",
    hrEmail: "hr@timorplaza.com",
  },

  social: {
    facebook: { handle: "timorplazadili", label: "Timor Plaza" },
    instagram: [{ handle: "timorplazadili" }, { handle: "timorplaza" }],
    youtube: [
      { label: "Timor Plaza" },
      { label: "Jape Group International" },
    ],
  },
} as const;

export interface SocialLink {
  network: "facebook" | "instagram" | "youtube";
  /** Visible / accessible name, e.g. "@timorplazadili". */
  label: string;
  href: string;
}

/**
 * Public links for the social channels. Facebook and Instagram use their
 * handles; for YouTube only the channel *names* are known, so those links open
 * a YouTube search for the channel until an exact channel URL is configured.
 */
export function buildSocialLinks(social: {
  facebook: { handle: string; label: string };
  instagram: string[];
  youtube: string[];
}): SocialLink[] {
  return [
    { network: "facebook", label: social.facebook.label, href: `https://www.facebook.com/${social.facebook.handle}` },
    ...social.instagram.map((h) => ({
      network: "instagram" as const,
      label: `@${h}`,
      href: `https://www.instagram.com/${h}`,
    })),
    ...social.youtube.map((name) => ({
      network: "youtube" as const,
      label: name,
      href: `https://www.youtube.com/results?search_query=${encodeURIComponent(name)}`,
    })),
  ];
}

export function formattedAddress(): string {
  const a = siteConfig.address;
  return `${a.street}, ${a.district}, ${a.city}, ${a.country}`;
}

/** Click-to-chat link for the floating WhatsApp concierge button. */
export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${siteConfig.contact.whatsappE164.replace("+", "")}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Directions / embed links built from the street address (no hard-coded coordinates). */
export function mapsDirectionsUrl(): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${siteConfig.name}, ${formattedAddress()}`,
  )}`;
}

export function mapsEmbedUrl(): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(
    `${siteConfig.name}, ${formattedAddress()}`,
  )}&output=embed`;
}
