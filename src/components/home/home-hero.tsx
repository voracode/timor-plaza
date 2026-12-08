"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Pause, Play, Radio, Search } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { MarkPattern } from "@/components/ui/layout";
import { useSearchPalette } from "@/components/search/search-provider";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string | null;
  /** e.g. "Next: Sat, 12 Dec, 5:00 PM" or null */
  when: string | null;
  live: boolean;
  imageUrl: string | null;
  href: string | null;
}

/**
 * Full-bleed hero. Dark on purpose (white text, brand squares) so it reads the
 * same in light and dark mode and keeps text legible over any uploaded photo.
 * Autoplay stops for people who prefer reduced motion, on hover/focus, and via the pause button.
 */
export function HomeHero({ slides, autoplayMs, eyebrow }: { slides: HeroSlide[]; autoplayMs: number; eyebrow: string }) {
  const t = useTranslations("Home");
  const common = useTranslations("Common");
  const { open } = useSearchPalette();
  const reduceMotion = useReducedMotion();

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);

  const count = slides.length;
  const playing = count > 1 && !paused && !interacting && !reduceMotion;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), autoplayMs);
    return () => window.clearInterval(id);
  }, [playing, count, autoplayMs]);

  const slide = slides[index % count]!;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("slideLabel")}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={() => setInteracting(false)}
      className="relative isolate overflow-hidden bg-slate-deep text-white"
    >
      {/* decorative brand squares */}
      <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-1/2 items-center justify-end pr-10 opacity-95 lg:flex" aria-hidden>
        <MarkPattern className="size-[26rem] drop-shadow-2xl" />
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_10%_-10%,rgba(2,132,199,0.25),transparent)]" aria-hidden />

      {slide.imageUrl ? (
        <>
          <Image key={slide.id} src={slide.imageUrl} alt="" fill unoptimized priority sizes="100vw" className="-z-20 object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/80 to-slate-deep/30" aria-hidden />
        </>
      ) : null}

      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        <div className="max-w-2xl" aria-live={playing ? "off" : "polite"}>
          <p className="mb-4 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{eyebrow}</p>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={slide.id}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} / ${count}`}
            >
              {slide.live ? (
                <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald px-3 py-1 text-xs font-bold text-slate-deep">
                  <Radio className="size-3.5" aria-hidden />
                  {t("liveNow")}
                </p>
              ) : null}
              <h1 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">{slide.title}</h1>
              {slide.subtitle ? <p className="mt-5 text-lg text-slate-300 text-pretty sm:text-xl">{slide.subtitle}</p> : null}
              {slide.when ? <p className="mt-4 text-sm font-semibold text-amber">{t("nextUp", { when: slide.when })}</p> : null}
              {slide.href ? (
                <Link
                  href={slide.href}
                  className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-slate-deep transition-colors hover:bg-slate-200"
                >
                  {common("learnMore")}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* unified search */}
        <button
          type="button"
          onClick={() => open()}
          className="mt-10 flex w-full max-w-xl items-center gap-3 rounded-full border border-white/20 bg-white/10 px-5 py-3.5 text-left text-slate-200 backdrop-blur transition-colors hover:bg-white/15"
        >
          <Search className="size-5 shrink-0" aria-hidden />
          <span className="flex-1 truncate">{t("searchPlaceholder")}</span>
          <kbd className="hidden rounded-md border border-white/25 px-1.5 py-0.5 font-sans text-[11px] font-semibold sm:inline" aria-hidden>
            Ctrl K
          </kbd>
          <span className="sr-only">{common("search")}</span>
        </button>

        {count > 1 ? (
          <div className="mt-8 flex items-center gap-4">
            <ul className="flex items-center gap-2">
              {slides.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={t("goToSlide", { n: i + 1 })}
                    aria-current={i === index}
                    className={cn("h-2 rounded-full transition-all", i === index ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/70")}
                  />
                </li>
              ))}
            </ul>
            {!reduceMotion ? (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? t("play") : t("pause")}
                className="flex size-8 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10"
              >
                {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
