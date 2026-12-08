import { getTranslations } from "next-intl/server";
import { Marquee } from "@/components/ui/marquee";

const WORDS = ["shop", "dine", "stay", "work", "play", "gather"] as const;
const SQUARES = ["bg-mark-red", "bg-mark-orange", "bg-mark-yellow", "bg-mark-green", "bg-mark-lime", "bg-mark-blue"] as const;

/** Slow-scrolling brand ticker under the hero: big italic serif words separated by the logo's squares. */
export async function Ticker() {
  const t = await getTranslations("Home.ticker");

  return (
    <div className="border-y border-white/10 bg-slate-deep py-5 text-white" aria-hidden>
      <Marquee duration={36}>
        {[...WORDS, ...WORDS].map((word, i) => (
          <span key={`${word}-${i}`} className="flex items-center">
            <span className="px-8 font-display text-3xl font-bold tracking-tight italic sm:text-5xl">{t(word)}</span>
            <span className={`size-3 shrink-0 sm:size-4 ${SQUARES[i % SQUARES.length]}`} aria-hidden />
          </span>
        ))}
      </Marquee>
    </div>
  );
}
