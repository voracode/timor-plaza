"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { HeroSetting, SettingMeta } from "./types";
import { isSafeUrl, isSlug } from "./validate";

type SlideKind = "event" | "banner";

interface SlideForm {
  kind: SlideKind;
  slug: string;
  imageUrl: string;
}

interface HeroForm {
  autoplayMs: string;
  slides: SlideForm[];
}

const MAX_SLIDES = 10;

const toForm = (h: HeroSetting): HeroForm => ({
  autoplayMs: String(h.autoplayMs),
  slides: h.slides.map((s) => ({ kind: s.kind, slug: s.slug ?? "", imageUrl: s.imageUrl ?? "" })),
});

function build(s: HeroForm): BuildResult<HeroForm> {
  const errors: Record<string, string> = {};

  const ms = Number(s.autoplayMs.trim());
  if (!s.autoplayMs.trim() || !Number.isInteger(ms) || ms < 2000 || ms > 30_000) errors.autoplayMs = "Enter a whole number of milliseconds between 2000 and 30000";

  const slides = s.slides.map((slide) => ({ kind: slide.kind, slug: slide.slug.trim(), imageUrl: slide.imageUrl.trim() }));
  const problem = slides
    .map((slide, i) => {
      if (slide.kind === "event") return isSlug(slide.slug) ? null : `Slide ${i + 1}: the event slug must be lowercase letters, digits and hyphens (e.g. saturday-night-market)`;
      return isSafeUrl(slide.imageUrl) ? null : `Slide ${i + 1}: the image must be an uploaded file path or an https:// address`;
    })
    .find(Boolean);
  if (problem) errors.slides = problem;
  else if (slides.length > MAX_SLIDES) errors.slides = `At most ${MAX_SLIDES} slides`;

  return {
    payload: {
      slides: slides.map((slide) => (slide.kind === "event" ? { kind: slide.kind, slug: slide.slug } : { kind: slide.kind, imageUrl: slide.imageUrl })),
      autoplayMs: ms,
    },
    normalized: { autoplayMs: String(ms), slides },
    errors,
  };
}

export function HeroCard({ initial, meta }: { initial: HeroSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("hero", toForm(initial), build);
  const { state, errors, update } = form;

  function setSlides(slides: SlideForm[]) {
    update({ slides });
  }
  function patchSlide(i: number, patch: Partial<SlideForm>) {
    setSlides(state.slides.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }
  function move(i: number, by: -1 | 1) {
    const j = i + by;
    if (j < 0 || j >= state.slides.length) return;
    const next = [...state.slides];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setSlides(next);
  }

  return (
    <SettingCard
      id="hero"
      title="Home page hero"
      description="Extra slides after the three built-in ones (mall, hotel, Saturday Night Market) on the home page carousel, in this order."
      meta={meta}
      form={form}
    >
      <Field id={`${uid}-autoplay`} label="Slide duration (milliseconds)" required error={errors.autoplayMs} hint="2000 to 30000. 7000 = seven seconds per slide." className="sm:max-w-xs">
        <Input id={`${uid}-autoplay`} inputMode="numeric" value={state.autoplayMs} onChange={(e) => update({ autoplayMs: e.target.value })} aria-invalid={Boolean(errors.autoplayMs)} />
      </Field>

      <div>
        <p className="mb-2 text-sm font-medium">Slides</p>
        {state.slides.length === 0 ? <p className="mb-2 text-sm text-muted">No extra slides. Only the built-in slides are shown.</p> : null}
        <ol className="space-y-3">
          {state.slides.map((slide, i) => (
            <li key={i} className="rounded-xl border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-[9rem_1fr_auto] sm:items-end">
                <Field id={`${uid}-kind-${i}`} label={`Slide ${i + 1} type`}>
                  <Select id={`${uid}-kind-${i}`} value={slide.kind} onChange={(e) => patchSlide(i, { kind: e.target.value as SlideKind })}>
                    <option value="event">Event</option>
                    <option value="banner">Banner image</option>
                  </Select>
                </Field>
                {slide.kind === "event" ? (
                  <Field id={`${uid}-slug-${i}`} label="Event slug" hint="The event's address name, from Events, promos & news.">
                    <Input id={`${uid}-slug-${i}`} value={slide.slug} onChange={(e) => patchSlide(i, { slug: e.target.value })} placeholder="saturday-night-market" spellCheck={false} autoCapitalize="none" />
                  </Field>
                ) : (
                  <Field id={`${uid}-img-${i}`} label="Image address" hint="An uploaded file path (/api/files/public/…) or an https:// link.">
                    <Input id={`${uid}-img-${i}`} value={slide.imageUrl} onChange={(e) => patchSlide(i, { imageUrl: e.target.value })} placeholder="https://" spellCheck={false} autoCapitalize="none" />
                  </Field>
                )}
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move slide ${i + 1} up`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => move(i, 1)} disabled={i === state.slides.length - 1} aria-label={`Move slide ${i + 1} down`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setSlides(state.slides.filter((_, j) => j !== i))} aria-label={`Remove slide ${i + 1}`}>
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {errors.slides ? (
          <p role="alert" className="mt-2 text-xs font-medium text-crimson-ink">
            {errors.slides}
          </p>
        ) : null}
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setSlides([...state.slides, { kind: "event", slug: "", imageUrl: "" }])} disabled={state.slides.length >= MAX_SLIDES}>
          <Plus className="size-4" aria-hidden />
          Add slide{state.slides.length >= MAX_SLIDES ? ` (max ${MAX_SLIDES})` : ""}
        </Button>
      </div>
    </SettingCard>
  );
}
