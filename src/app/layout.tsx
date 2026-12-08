import type { ReactNode } from "react";

/**
 * Pass-through root layout. The real <html>/<body> live in
 * `[locale]/layout.tsx` so the lang attribute follows the active locale.
 * Next.js needs a root layout file for `[locale]/not-found.tsx` to be used
 * when a locale page calls notFound() (e.g. the catch-all route).
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
