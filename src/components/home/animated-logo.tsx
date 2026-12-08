"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** The six squares of the Timor Plaza mark ("T" + "P"), in grid cells of a 316-unit box. */
const SQUARES = [
  { col: 0, row: 0, color: "var(--color-mark-red)" },
  { col: 1, row: 0, color: "var(--color-mark-orange)" },
  { col: 2, row: 0, color: "var(--color-mark-yellow)" },
  { col: 1, row: 1, color: "var(--color-mark-green)" },
  { col: 2, row: 1, color: "var(--color-mark-lime)" },
  { col: 1, row: 2, color: "var(--color-mark-blue)" },
] as const;

const CELL = 108;
const SIZE = 100;

/**
 * Hero emblem: the logo assembles itself (each square springs in from a different direction),
 * then idles with a gentle float, while a light sweeps around the glass plate's border.
 * Hovering spreads the squares apart. Everything stands still for visitors who prefer less motion.
 */
export function AnimatedLogo({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("Brand");
  return <AnimatedLogoView compact={compact} name={t("name")} tagline={t("tagline")} />;
}

/** Same emblem with plain strings, for places without the i18n provider (the English-only admin). */
export function AnimatedLogoView({ compact = false, name, tagline }: { compact?: boolean; name: string; tagline: string }) {
  const reduceMotion = useReducedMotion();
  const [spread, setSpread] = useState(false);

  return (
    <div className="relative" onMouseEnter={() => setSpread(true)} onMouseLeave={() => setSpread(false)} aria-hidden>
      {/* breathing glow behind the plate */}
      <motion.div
        className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,0.35),rgba(217,38,59,0.18)_55%,transparent)] blur-2xl"
        animate={reduceMotion ? undefined : { opacity: [0.55, 1, 0.55], scale: [0.95, 1.05, 0.95] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        className="relative overflow-hidden rounded-[2rem] p-px shadow-2xl"
        initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
      >
        {/* travelling light on the border */}
        <motion.div
          className="absolute -inset-[100%]"
          style={{ background: "conic-gradient(from 0deg, transparent 0 62%, var(--color-mark-yellow) 78%, var(--color-mark-red) 90%, transparent)" }}
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
        />
        <div className={cn("relative rounded-[calc(2rem-1px)] bg-slate-deep/75 backdrop-blur-xl", compact ? "px-6 py-5 xl:px-7" : "px-8 py-7 xl:px-10 xl:py-9")}>
          <svg viewBox="0 0 316 316" className={cn("mx-auto block overflow-visible", compact ? "w-20 xl:w-24" : "w-28 xl:w-36")} focusable="false">
            {SQUARES.map((s, i) => {
              const dx = s.col - 1;
              const dy = s.row - 1;
              return (
                <motion.g
                  key={i}
                  animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
                  transition={{ duration: 3.2 + i * 0.35, repeat: Infinity, ease: "easeInOut", delay: 1.6 + i * 0.2 }}
                >
                  <motion.rect
                    x={s.col * CELL}
                    y={s.row * CELL}
                    width={SIZE}
                    height={SIZE}
                    rx={6}
                    fill={s.color}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                    initial={reduceMotion ? false : { opacity: 0, scale: 0.1, rotate: 90, x: (dx || 1) * 160, y: (dy || -1) * 160 }}
                    animate={
                      spread
                        ? { opacity: 1, scale: 1, rotate: 0, x: dx * 14, y: dy * 14, transition: { type: "spring", stiffness: 220, damping: 16 } }
                        : { opacity: 1, scale: 1, rotate: 0, x: 0, y: 0, transition: { type: "spring", stiffness: 120, damping: 14, delay: 0.5 + i * 0.12 } }
                    }
                  />
                </motion.g>
              );
            })}
          </svg>

          <motion.div
            className={cn("text-center text-white", compact ? "mt-4" : "mt-6")}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.3 }}
          >
            <p className={cn("font-extrabold tracking-[0.2em] uppercase", compact ? "text-sm" : "text-lg xl:text-xl")}>{name}</p>
            <p className={cn("mt-1 font-medium tracking-[0.3em] text-slate-300 uppercase", compact ? "text-[9px]" : "text-[11px]")}>{tagline}</p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
