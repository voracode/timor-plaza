"use client";

import { motion, useReducedMotion } from "framer-motion";

export interface TimelineEntry {
  id: string;
  year: string;
  title: string;
  body: string;
}

const DOTS = [
  "bg-mark-red",
  "bg-mark-orange",
  "bg-mark-yellow",
  "bg-mark-green",
  "bg-mark-lime",
  "bg-mark-blue",
] as const;

/**
 * Vertical visual timeline: the year in large serif type beside each entry on desktop. Entries
 * fade in as they scroll into view (once); with `prefers-reduced-motion` they are simply shown.
 * It is a real ordered list, so it reads correctly with a screen reader and without JavaScript.
 */
export function Timeline({ entries, label }: { entries: TimelineEntry[]; label: string }) {
  const reduce = useReducedMotion();

  return (
    <ol aria-label={label} className="relative ml-3 border-l-2 border-line pl-8 sm:ml-5 sm:pl-12">
      {entries.map((entry, i) => (
        <motion.li
          key={entry.id}
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative pb-12 last:pb-0 lg:grid lg:grid-cols-[12rem_1fr] lg:gap-10"
        >
          <span
            aria-hidden
            className={`absolute top-2 -left-[2.65rem] size-5 rounded-md ring-4 ring-background sm:-left-[3.65rem] sm:size-6 ${DOTS[i % DOTS.length]}`}
          />
          <p className="font-display text-2xl leading-tight font-bold text-crimson-ink sm:text-3xl lg:text-4xl">{entry.year}</p>
          <div className="mt-1 lg:mt-0">
            <h3 className="text-xl font-bold tracking-tight text-balance sm:text-2xl">{entry.title}</h3>
            <p className="mt-2 max-w-2xl text-muted text-pretty">{entry.body}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
