"use client";

import { useId } from "react";
import { Field, Input } from "@/components/ui/field";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { NotificationsSetting, SettingMeta } from "./types";
import { isEmail } from "./validate";

interface NotificationsForm {
  emailEnabled: boolean;
  telegramEnabled: boolean;
  hrEmail: string;
  inquiryEmail: string;
}

const toForm = (n: NotificationsSetting): NotificationsForm => ({
  emailEnabled: n.emailEnabled,
  telegramEnabled: n.telegramEnabled,
  hrEmail: n.hrEmail ?? "",
  inquiryEmail: n.inquiryEmail ?? "",
});

function build(s: NotificationsForm): BuildResult<NotificationsForm> {
  const hrEmail = s.hrEmail.trim().toLowerCase();
  const inquiryEmail = s.inquiryEmail.trim().toLowerCase();
  const errors: Record<string, string> = {};
  if (hrEmail && !isEmail(hrEmail)) errors.hrEmail = "Enter a valid e-mail address";
  if (inquiryEmail && !isEmail(inquiryEmail)) errors.inquiryEmail = "Enter a valid e-mail address";
  return {
    // An empty address means "not set": omit the key rather than send "".
    payload: { emailEnabled: s.emailEnabled, telegramEnabled: s.telegramEnabled, ...(hrEmail ? { hrEmail } : {}), ...(inquiryEmail ? { inquiryEmail } : {}) },
    normalized: { ...s, hrEmail, inquiryEmail },
    errors,
  };
}

function Toggle({ id, checked, onChange, title, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; title: string; children: string }) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 rounded-xl border border-line bg-background p-3">
      <input id={id} type="checkbox" role="switch" className="mt-0.5 size-4 accent-ocean" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-sm">
        <b>{title}</b>
        <span className="block text-muted">{children}</span>
      </span>
    </label>
  );
}

export function NotificationsCard({ initial, meta }: { initial: NotificationsSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("notifications", toForm(initial), build);
  const { state, errors, update } = form;

  return (
    <SettingCard
      id="notifications"
      title="Notifications"
      description="Who is alerted about new enquiries and job applications. Mail server and Telegram bot credentials are server configuration and are never shown or editable here."
      meta={meta}
      form={form}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Toggle id={`${uid}-email`} checked={state.emailEnabled} onChange={(v) => update({ emailEnabled: v })} title="E-mail alerts">
          Send an e-mail to staff for each new enquiry and application.
        </Toggle>
        <Toggle id={`${uid}-telegram`} checked={state.telegramEnabled} onChange={(v) => update({ telegramEnabled: v })} title="Telegram alerts">
          Post leasing leads and urgent enquiries to the Telegram group.
        </Toggle>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${uid}-hr`} label="HR notification e-mail" error={errors.hrEmail} hint="New job applications. Empty = the server default.">
          <Input id={`${uid}-hr`} type="email" value={state.hrEmail} onChange={(e) => update({ hrEmail: e.target.value })} maxLength={254} aria-invalid={Boolean(errors.hrEmail)} />
        </Field>
        <Field id={`${uid}-inquiry`} label="Enquiries e-mail" error={errors.inquiryEmail} hint="New contact and leasing enquiries. Empty = no e-mail alert (they still appear in the inbox).">
          <Input id={`${uid}-inquiry`} type="email" value={state.inquiryEmail} onChange={(e) => update({ inquiryEmail: e.target.value })} maxLength={254} aria-invalid={Boolean(errors.inquiryEmail)} />
        </Field>
      </div>
    </SettingCard>
  );
}
