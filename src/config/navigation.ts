import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Building2,
  Home,
  MapPin,
  Sparkles,
  Store,
  Users,
} from "lucide-react";

export type NavKey =
  | "home"
  | "about"
  | "promosEvents"
  | "storesDining"
  | "corporateLeasing"
  | "careers"
  | "contact";

export interface NavItem {
  key: NavKey;
  href: string;
  icon: LucideIcon;
}

/** Primary navigation (labels live in messages/*.json under `Nav`). */
export const primaryNav: readonly NavItem[] = [
  { key: "home", href: "/", icon: Home },
  { key: "about", href: "/about", icon: Building2 },
  { key: "promosEvents", href: "/happenings", icon: Sparkles },
  { key: "storesDining", href: "/stores", icon: Store },
  { key: "corporateLeasing", href: "/corporate", icon: Briefcase },
  { key: "careers", href: "/careers", icon: Users },
  { key: "contact", href: "/contact", icon: MapPin },
] as const;
