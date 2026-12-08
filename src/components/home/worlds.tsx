import { ArrowUpRight, Briefcase, Sparkles, Utensils } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Container, MarkPattern, Section, SectionHeading } from "@/components/ui/layout";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import type { HomeData } from "@/server/public/types";

/**
 * "One address for everything": an asymmetric bento of the three reasons to visit.
 * Dining is the big photographic tile; entertainment is a bold colour block; business is photo + navy.
 */
export async function Worlds({ counts }: { counts: HomeData["counts"] }) {
  const t = await getTranslations("Home");

  const arrow = (
    <span className="flex size-12 items-center justify-center rounded-full bg-white text-slate-deep transition duration-300 group-hover:rotate-45 group-hover:bg-amber">
      <ArrowUpRight className="size-5" aria-hidden />
    </span>
  );

  return (
    <Section className="py-16 sm:py-24">
      <Container>
        <SectionHeading eyebrow={t("worldsEyebrow")} title={t("worldsTitle")} size="xl" className="reveal mb-10 sm:mb-14" />

        <div className="grid gap-4 lg:min-h-[40rem] lg:grid-cols-3 lg:grid-rows-2 lg:gap-5">
          {/* DINING — photographic, large */}
          <Link
            href="/stores?group=dining"
            className="group reveal relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[1.75rem] p-7 text-white sm:p-10 lg:col-span-2 lg:row-span-2"
          >
            <Image src={PHOTOS.market.src} alt="" fill sizes="(min-width: 1024px) 66vw, 100vw" className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105" style={{ objectPosition: PHOTOS.market.position }} />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-deep via-slate-deep/55 to-slate-deep/5" aria-hidden />
            <Utensils className="absolute top-7 right-7 size-8 text-white/80 sm:top-10 sm:right-10" aria-hidden />
            <p className="text-xs font-semibold tracking-[0.18em] text-amber uppercase">{t("pillars.food.kicker")}</p>
            <h3 className="mt-3 max-w-xl font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl">{t("pillars.food.title")}</h3>
            <p className="mt-4 max-w-lg text-base text-slate-200 sm:text-lg">{t("pillars.food.body")}</p>
            <div className="mt-8 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{t("pillars.food.stat", { count: counts.dining })}</p>
                <p className="text-sm text-slate-300">{t("pillars.food.cta")}</p>
              </div>
              {arrow}
            </div>
          </Link>

          {/* ENTERTAINMENT — colour block */}
          <Link
            href="/happenings"
            className="group reveal relative isolate flex min-h-[19rem] flex-col justify-end overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#d9263b] to-[#e8650c] p-7 text-white sm:p-8"
          >
            <Sparkles className="absolute -top-6 -right-6 -z-10 size-44 rotate-12 text-white/15 transition-transform duration-700 group-hover:rotate-45" aria-hidden />
            <p className="text-xs font-semibold tracking-[0.18em] text-white/85 uppercase">{t("pillars.fun.kicker")}</p>
            <h3 className="mt-2 font-display text-3xl leading-[1.1] font-bold tracking-tight text-balance">{t("pillars.fun.title")}</h3>
            <p className="mt-3 line-clamp-3 text-sm text-white/90">{t("pillars.fun.body")}</p>
            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-sm font-semibold">{t("pillars.fun.stat", { count: counts.happenings + counts.nowShowing })}</p>
              {arrow}
            </div>
          </Link>

          {/* BUSINESS — navy with the mark */}
          <Link
            href="/corporate"
            className="group reveal relative isolate flex min-h-[19rem] flex-col justify-end overflow-hidden rounded-[1.75rem] bg-slate-deep p-7 text-white sm:p-8"
          >
            <Image src={PHOTOS.mall.src} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="-z-20 object-cover opacity-45 transition-transform duration-700 group-hover:scale-105" style={{ objectPosition: "30% 40%" }} />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-deep via-slate-deep/70 to-slate-deep/30" aria-hidden />
            <div className="absolute top-6 right-6 -z-10 opacity-90" aria-hidden>
              <MarkPattern className="size-16" />
            </div>
            <Briefcase className="mb-3 size-7 text-amber" aria-hidden />
            <p className="text-xs font-semibold tracking-[0.18em] text-sky-300 uppercase">{t("pillars.business.kicker")}</p>
            <h3 className="mt-2 font-display text-3xl leading-[1.1] font-bold tracking-tight text-balance">{t("pillars.business.title")}</h3>
            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-sm font-semibold">{t("pillars.business.stat", { count: counts.corporate })}</p>
              {arrow}
            </div>
          </Link>
        </div>
      </Container>
    </Section>
  );
}
