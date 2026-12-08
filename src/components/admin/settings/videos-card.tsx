"use client";

import { ExternalLink } from "lucide-react";
import { useId } from "react";
import { Field, Input } from "@/components/ui/field";
import { youtubeId } from "@/lib/youtube";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { SettingMeta, VideosSetting } from "./types";

/** Each field holds whatever was pasted (URL or id); it is reduced to the 11-character id on save. */
interface VideosForm {
  aboutYoutubeId: string;
  careersYoutubeId: string;
}

const NOT_RECOGNISED = "That is not a YouTube link or video id. Paste the video's address (watch, youtu.be, embed or shorts) or its 11-character id.";

function build(s: VideosForm): BuildResult<VideosForm> {
  const errors: Record<string, string> = {};
  const out: Record<keyof VideosForm, string | null> = { aboutYoutubeId: null, careersYoutubeId: null };
  for (const key of ["aboutYoutubeId", "careersYoutubeId"] as const) {
    const raw = s[key].trim();
    if (!raw) continue;
    const id = youtubeId(raw);
    if (id) out[key] = id;
    else errors[key] = NOT_RECOGNISED;
  }
  return {
    payload: { aboutYoutubeId: out.aboutYoutubeId, careersYoutubeId: out.careersYoutubeId },
    normalized: { aboutYoutubeId: out.aboutYoutubeId ?? "", careersYoutubeId: out.careersYoutubeId ?? "" },
    errors,
  };
}

function VideoField({ id, label, hint, value, error, onChange }: { id: string; label: string; hint: string; value: string; error?: string; onChange: (v: string) => void }) {
  const detected = youtubeId(value);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" spellCheck={false} autoCapitalize="none" aria-invalid={Boolean(error)} />
      {value.trim() && detected && !error ? (
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-emerald-ink">
          Video id <code className="font-mono">{detected}</code>
          <a href={`https://www.youtube.com/watch?v=${detected}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ocean-ink hover:underline">
            Check on YouTube
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </p>
      ) : null}
    </Field>
  );
}

export function VideosCard({ initial, meta }: { initial: VideosSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm<VideosForm>("videos", { aboutYoutubeId: initial.aboutYoutubeId ?? "", careersYoutubeId: initial.careersYoutubeId ?? "" }, build);
  const { state, errors, update } = form;

  return (
    <SettingCard id="videos" title="Videos" description="YouTube videos embedded on the About and Careers pages. Leave one empty and that page links to YouTube instead of embedding." meta={meta} form={form}>
      <VideoField id={`${uid}-about`} label="About page video" hint="Paste the YouTube link or the video id." value={state.aboutYoutubeId} error={errors.aboutYoutubeId} onChange={(v) => update({ aboutYoutubeId: v })} />
      <VideoField id={`${uid}-careers`} label="Careers page video" hint="Paste the YouTube link or the video id." value={state.careersYoutubeId} error={errors.careersYoutubeId} onChange={(v) => update({ careersYoutubeId: v })} />
    </SettingCard>
  );
}
