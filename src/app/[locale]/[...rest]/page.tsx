import { notFound } from "next/navigation";

/**
 * Catch-all for any unmatched path under a locale (e.g. /en/xyz). Triggering
 * notFound() here renders `[locale]/not-found.tsx` inside the locale layout,
 * so the 404 is on-brand and translated instead of Next's bare default page.
 */
export default function CatchAllPage() {
  notFound();
}
