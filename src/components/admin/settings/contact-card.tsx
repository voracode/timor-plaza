"use client";

import { useId } from "react";
import { Field, Input } from "@/components/ui/field";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { ContactSetting, SettingMeta } from "./types";
import { isEmail, requiredLine } from "./validate";

function build(s: ContactSetting): BuildResult<ContactSetting> {
  const value: ContactSetting = { phone: s.phone.trim(), whatsapp: s.whatsapp.trim(), hrEmail: s.hrEmail.trim().toLowerCase() };
  const errors: Record<string, string> = {};
  const phone = requiredLine(value.phone, 30, "Phone");
  if (phone) errors.phone = phone;
  const whatsapp = requiredLine(value.whatsapp, 30, "WhatsApp");
  if (whatsapp) errors.whatsapp = whatsapp;
  if (!value.hrEmail) errors.hrEmail = "HR e-mail is required";
  else if (!isEmail(value.hrEmail)) errors.hrEmail = "Enter a valid e-mail address";
  return { payload: value, normalized: value, errors };
}

export function ContactCard({ initial, meta }: { initial: ContactSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("contact", initial, build);
  const { state, errors, update } = form;

  return (
    <SettingCard id="contact" title="Contact" description="Numbers and the careers inbox shown on the Contact and Careers pages and in the footer." meta={meta} form={form}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${uid}-phone`} label="Phone" required error={errors.phone} hint="As visitors should read it, e.g. +670 331 6688">
          <Input id={`${uid}-phone`} type="tel" value={state.phone} onChange={(e) => update({ phone: e.target.value })} maxLength={30} aria-invalid={Boolean(errors.phone)} />
        </Field>
        <Field id={`${uid}-whatsapp`} label="WhatsApp" required error={errors.whatsapp} hint="Used for the concierge chat button.">
          <Input id={`${uid}-whatsapp`} type="tel" value={state.whatsapp} onChange={(e) => update({ whatsapp: e.target.value })} maxLength={30} aria-invalid={Boolean(errors.whatsapp)} />
        </Field>
        <Field id={`${uid}-hr`} label="HR e-mail" required error={errors.hrEmail} hint="Shown to job seekers on the Careers page." className="sm:col-span-2">
          <Input id={`${uid}-hr`} type="email" value={state.hrEmail} onChange={(e) => update({ hrEmail: e.target.value })} maxLength={254} aria-invalid={Boolean(errors.hrEmail)} />
        </Field>
      </div>
    </SettingCard>
  );
}
