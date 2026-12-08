"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  Building2,
  CalendarDays,
  Clock,
  DoorOpen,
  MapPin,
  Music,
  Pause,
  Play,
  Radio,
  Store,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { AnimatedLogo } from "./animated-logo";
import type { HeroIcon, HeroSlide } from "./hero-types";

const ICONS: Record<HeroIcon, LucideIcon> = {
  clock: Clock,
  store: Store,
  utensils: Utensils,
  building: Building2,
  pin: MapPin,
  music: Music,
  family: Users,
  bed: BedDouble,
  calendar: CalendarDays,
  door: DoorOpen,
};

/**
 * Full-bleed photographic hero. The photo sits behind a navy fade on the text side, so white
 * text stays legible over any picture and the look is the same in light and dark mode.
 * Autoplay stops for people who prefer reduced motion, on hover/focus, and via the pause button.
 */
export function HomeHero({ slides, autoplayMs }: { slides: HeroSlide[]; autoplayMs: number }) {
  const t = useTranslations("Home");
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

  const active = index % count;
  const slide = slides[active]!;
  const EyebrowIcon = ICONS[slide.eyebrowIcon];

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
      {/* photography, cross-faded */}
      {slides.map((s, i) => (
        <div
          key={s.id}
          aria-hidden
          className={cn("absolute inset-0 -z-20 motion-reduce:!transform-none", i === active ? "opacity-100" : "opacity-0")}
          // Slow "Ken Burns" push-in on the active photo; the inactive one snaps back once it has faded out.
          style={{
            transform: i === active && !reduceMotion ? "scale(1.07)" : "scale(1)",
            transition: i === active ? "opacity 700ms, transform 12000ms linear" : "opacity 700ms, transform 0s 700ms",
          }}
        >
          <Image
            src={s.imageUrl}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            quality={80}
            unoptimized={s.imageUrl.startsWith("/api/")}
            className="object-cover"
            style={{ objectPosition: s.imagePosition }}
          />
        </div>
      ))}

      {/* navy fade on the text side + a floor under the facts bar */}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep from-0% via-slate-deep/75 via-32% to-transparent to-72% max-lg:via-slate-deep/85 max-lg:to-slate-deep/60"
        aria-hidden
      />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-2/5 bg-gradient-to-t from-slate-deep/80 to-transparent" aria-hidden />

      <div className="relative mx-auto flex min-h-[40rem] w-full max-w-7xl flex-col px-4 pt-14 pb-8 sm:px-6 lg:min-h-[44rem] lg:px-8 lg:pt-20 lg:pb-10">
        {/* brand emblem on the empty right side (desktop only; the photo and text carry mobile) */}
        <div className="pointer-events-none absolute top-[45%] right-8 z-10 hidden -translate-y-1/2 lg:block xl:right-10">
          <div className="pointer-events-auto">
            <AnimatedLogo />
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slide.id}
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${active + 1} / ${count}`}
            aria-live={playing ? "off" : "polite"}
            className="flex flex-1 flex-col"
          >
            <div className="my-auto max-w-2xl py-6">
              <div className="mb-6 flex flex-wrap items-center gap-2">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-[0.14em] uppercase backdrop-blur">
                  <EyebrowIcon className="size-3.5 text-amber" aria-hidden />
                  {slide.eyebrow}
                </p>
                {slide.live ? (
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald px-3 py-1.5 text-xs font-bold text-slate-deep">
                    <Radio className="size-3.5" aria-hidden />
                    {t("liveNow")}
                  </p>
                ) : null}
              </div>

              <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">{slide.title}</h1>
              {slide.subtitle ? <p className="mt-4 text-xl font-medium text-balance text-white sm:text-2xl">{slide.subtitle}</p> : null}
              {slide.body ? <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 text-pretty sm:text-lg">{slide.body}</p> : null}

              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={slide.primary.href} className={buttonVariants({ variant: "hero", size: "lg" })}>
                  {slide.primary.label}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                {slide.secondary ? (
                  <Link href={slide.secondary.href} className={buttonVariants({ variant: "glass", size: "lg" })}>
                    {slide.secondary.label}
                  </Link>
                ) : null}
              </div>
            </div>

            {slide.facts.length ? (
              // On wide screens the bar is left-aligned and stops short of the slider controls (bottom right) so they never overlap.
              <ul className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl lg:mx-0 lg:max-w-[calc(100%-17rem)] lg:justify-start border border-white/15 bg-slate-deep/55 px-5 py-3 text-sm font-medium backdrop-blur-md">
                {slide.facts.map((fact) => {
                  const Icon = ICONS[fact.icon];
                  return (
                    <li key={fact.text} className="flex items-center gap-2">
                      <Icon className="size-4 shrink-0 text-amber" aria-hidden />
                      <span>{fact.text}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </motion.div>
        </AnimatePresence>

        {count > 1 ? (
          <div className="mt-6 flex items-center justify-center gap-4 lg:absolute lg:right-8 lg:bottom-11 lg:mt-0">
            <p className="font-display text-lg font-bold tabular-nums" aria-hidden>
              {String(active + 1).padStart(2, "0")}
              <span className="text-white/50"> / {String(count).padStart(2, "0")}</span>
            </p>
            <ul className="flex items-center gap-2">
              {slides.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={t("goToSlide", { n: i + 1 })}
                    aria-current={i === active}
                    className="flex h-6 w-10 items-center"
                  >
                    {/* segmented progress: the active segment fills over the autoplay interval */}
                    <span className="relative block h-1 w-full overflow-hidden rounded-full bg-white/30">
                      {i === active ? (
                        <span
                          key={`${active}-${playing}`}
                          className="absolute inset-0 origin-left rounded-full bg-white"
                          style={playing ? { animation: `tp-progress ${autoplayMs}ms linear forwards` } : undefined}
                        />
                      ) : null}
                    </span>
                  </button>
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
