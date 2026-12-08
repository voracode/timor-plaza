export type HeroIcon = "clock" | "store" | "utensils" | "building" | "pin" | "music" | "family" | "bed" | "calendar" | "door";

export interface HeroFact {
  icon: HeroIcon;
  text: string;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  eyebrowIcon: HeroIcon;
  title: string;
  subtitle: string | null;
  body: string | null;
  /** Happening right now (shows the "Live now" badge). */
  live: boolean;
  imageUrl: string;
  /** CSS object-position, so the subject stays visible next to the text column. */
  imagePosition: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string } | null;
  facts: HeroFact[];
}
