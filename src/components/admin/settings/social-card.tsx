"use client";

import { useId } from "react";
import { Field, Input } from "@/components/ui/field";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import { StringListEditor } from "./string-list-editor";
import type { SettingMeta, SocialSetting } from "./types";
import { requiredLine, stripAt } from "./validate";

interface SocialForm {
  facebookHandle: string;
  facebookLabel: string;
  instagram: string[];
  youtube: string[];
}

const toForm = (s: SocialSetting): SocialForm => ({ facebookHandle: s.facebook.handle, facebookLabel: s.facebook.label, instagram: [...s.instagram], youtube: [...s.youtube] });

function build(s: SocialForm): BuildResult<SocialForm> {
  const errors: Record<string, string> = {};
  const facebookHandle = stripAt(s.facebookHandle);
  const facebookLabel = s.facebookLabel.trim();
  const instagram = s.instagram.map(stripAt).filter(Boolean);
  const youtube = s.youtube.map((y) => y.trim()).filter(Boolean);

  const handleError = requiredLine(facebookHandle, 60, "Facebook handle");
  const labelError = requiredLine(facebookLabel, 60, "Facebook name");
  if (handleError || labelError) errors.facebook = handleError ?? labelError ?? "Invalid";
  else if (!/^[A-Za-z0-9._-]+$/.test(facebookHandle)) errors.facebook = "Facebook handle: letters, digits, dots, dashes and underscores only (no spaces or links)";

  const badInstagram = instagram.find((h) => !/^[A-Za-z0-9._]+$/.test(h) || h.length > 60);
  if (badInstagram) errors.instagram = `“${badInstagram}” is not a valid Instagram handle (letters, digits, dots and underscores)`;
  else if (instagram.length > 5) errors.instagram = "At most 5 Instagram accounts";

  if (youtube.some((y) => y.length > 80)) errors.youtube = "Channel names must be at most 80 characters";
  else if (youtube.length > 5) errors.youtube = "At most 5 YouTube channels";

  const normalized: SocialForm = { facebookHandle, facebookLabel, instagram, youtube };
  return { payload: { facebook: { handle: facebookHandle, label: facebookLabel }, instagram, youtube }, normalized, errors };
}

export function SocialCard({ initial, meta }: { initial: SocialSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("social", toForm(initial), build);
  const { state, errors, update } = form;

  return (
    <SettingCard id="social" title="Social links" description="Shown in the footer and on the Contact page." meta={meta} form={form}>
      <div>
        <p className="mb-2 text-sm font-medium">Facebook</p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id={`${uid}-fb-handle`} label="Page handle" hint="The part after facebook.com/" error={errors.facebook}>
            <Input id={`${uid}-fb-handle`} value={state.facebookHandle} onChange={(e) => update({ facebookHandle: e.target.value }, "facebook")} maxLength={60} aria-invalid={Boolean(errors.facebook)} autoCapitalize="none" spellCheck={false} />
          </Field>
          <Field id={`${uid}-fb-label`} label="Display name" hint="Visible link text.">
            <Input id={`${uid}-fb-label`} value={state.facebookLabel} onChange={(e) => update({ facebookLabel: e.target.value }, "facebook")} maxLength={60} aria-invalid={Boolean(errors.facebook)} />
          </Field>
        </div>
      </div>

      <div>
        <p id={`${uid}-ig`} className="mb-2 text-sm font-medium">Instagram accounts</p>
        <StringListEditor id={`${uid}-ig-item`} label="Instagram handle" values={state.instagram} onChange={(v) => update({ instagram: v })} max={5} prefix="@" placeholder="timorplazadili" maxLength={61} addLabel="Add account" />
        {errors.instagram ? (
          <p role="alert" className="mt-2 text-xs font-medium text-crimson-ink">
            {errors.instagram}
          </p>
        ) : null}
      </div>

      <div>
        <p id={`${uid}-yt`} className="mb-1 text-sm font-medium">YouTube channels</p>
        <p className="mb-2 text-xs text-muted">Channel names. The footer links to a YouTube search for each name.</p>
        <StringListEditor id={`${uid}-yt-item`} label="YouTube channel" values={state.youtube} onChange={(v) => update({ youtube: v })} max={5} placeholder="Timor Plaza" addLabel="Add channel" />
        {errors.youtube ? (
          <p role="alert" className="mt-2 text-xs font-medium text-crimson-ink">
            {errors.youtube}
          </p>
        ) : null}
      </div>
    </SettingCard>
  );
}
