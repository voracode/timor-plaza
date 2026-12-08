import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/plus-jakarta-sans";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Timor Plaza Admin" },
  robots: { index: false, follow: false },
};

// Applies a saved light/dark choice before first paint (no flash). Sits in <head>, runs once.
const THEME_BOOT = `try{var t=localStorage.getItem("tp-admin-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

/**
 * Root of the staff area. It owns its own <html>/<body> (the public site's lives in
 * `[locale]/layout.tsx`), is English-only and never indexed. Pages under `(panel)` add the
 * sidebar; `login` stays bare.
 */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}
