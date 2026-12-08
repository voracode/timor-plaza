import { getTranslations } from "next-intl/server";
import { Container, MarkPattern } from "@/components/ui/layout";
import { CountUp } from "@/components/ui/count-up";
import type { HomeData } from "@/server/public/types";

/** Full-bleed navy band of live numbers (counted from the database), huge serif figures with the logo squares behind. */
export async function StatsBand({ counts }: { counts: HomeData["counts"] }) {
  const t = await getTranslations("Home.statsLabels");

  const stats = [
    { key: "stores", value: counts.stores, color: "text-mark-yellow" },
    { key: "dining", value: counts.dining, color: "text-mark-orange" },
    { key: "corporate", value: counts.corporate, color: "text-mark-blue" },
    { key: "happenings", value: counts.happenings + counts.nowShowing, color: "text-mark-lime" },
  ] as const;

  return (
    <section className="relative isolate overflow-hidden bg-slate-deep text-white">
      <div className="pointer-events-none absolute -top-16 -left-16 -z-10 opacity-[0.07]" aria-hidden>
        <MarkPattern className="size-[28rem]" />
      </div>
      <div className="brand-strip" aria-hidden />
      <Container className="py-16 sm:py-24">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.key} className="reveal border-l border-white/15 pl-5 sm:pl-8">
              <dd className={`font-display text-6xl leading-none font-bold tracking-tight tabular-nums sm:text-7xl lg:text-8xl ${s.color}`}>
                <CountUp value={s.value} />
              </dd>
              <dt className="mt-4 text-sm font-semibold tracking-[0.14em] text-slate-300 uppercase sm:text-base">{t(s.key)}</dt>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
