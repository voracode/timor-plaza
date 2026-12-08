"use client";

import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const RADIUS = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Appears once the visitor has scrolled roughly one screen. */
const SHOW_AFTER_PX = 600;

function subscribe(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** Scroll position as a whole percentage (0–100); primitives keep useSyncExternalStore snapshots stable. */
function getPercent(): number {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  return scrollable > 0 ? Math.min(100, Math.round((window.scrollY / scrollable) * 100)) : 0;
}
const getVisible = () => window.scrollY > SHOW_AFTER_PX;

/**
 * Elegant "back to top": a navy glass disc whose outline fills in the logo's colours as you read
 * down the page, sitting just above the WhatsApp button. Fades in after one screen of scrolling.
 */
export function BackToTop() {
  const t = useTranslations("Common");
  const percent = useSyncExternalStore(subscribe, getPercent, () => 0);
  const visible = useSyncExternalStore(subscribe, getVisible, () => false);

  function toTop() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label={t("backToTop")}
      title={t("backToTop")}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={cn(
        "group fixed right-5 bottom-[5.25rem] z-30 flex size-12 items-center justify-center rounded-full bg-slate-deep/90 text-white shadow-xl shadow-slate-deep/30 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:bg-slate-deep sm:right-7 sm:bottom-24",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden focusable="false">
        <defs>
          <linearGradient id="tp-btt-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-mark-red)" />
            <stop offset="50%" stopColor="var(--color-mark-orange)" />
            <stop offset="100%" stopColor="var(--color-mark-yellow)" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
        <circle
          cx="24"
          cy="24"
          r={RADIUS}
          fill="none"
          stroke="url(#tp-btt-gradient)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-150"
        />
      </svg>
      <ArrowUp className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden />
    </button>
  );
}
