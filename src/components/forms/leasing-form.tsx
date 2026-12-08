"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Honeypot, Input, Select, Textarea } from "@/components/ui/field";
import { submitLeasingInquiry } from "@/server/actions/public";
import { fieldError, useServerForm } from "./use-server-form";

export interface SpaceOption {
  id: string;
  label: string;
}

/** Commercial leasing enquiry. `defaultSpaceId` pre-selects the unit the visitor clicked "Enquire" on. */
export function LeasingForm({ spaces, defaultSpaceId }: { spaces: SpaceOption[]; defaultSpaceId?: string }) {
  const t = useTranslations("Leasing");
  const f = useTranslations("ContactForm");
  const common = useTranslations("Common");
  const locale = useLocale();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useServerForm(submitLeasingInquiry);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  const invalid = (name: string) => fieldError(state, name) !== null;
  const id = (name: string) => `${uid}-${name}`;
  const hint = (name: string) => (invalid(name) ? f("errors.fields") : null);

  return (
    <form ref={formRef} action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="type" value="LEASING" />
      <Honeypot />

      <Field id={id("leasingSpaceId")} label={t("interestedIn")} className="sm:col-span-2">
        <Select id={id("leasingSpaceId")} name="leasingSpaceId" defaultValue={defaultSpaceId ?? ""}>
          <option value="">{t("generalEnquiry")}</option>
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field id={id("fullName")} label={f("fullName")} required error={hint("fullName")}>
        <Input id={id("fullName")} name="fullName" autoComplete="name" required maxLength={120} aria-invalid={invalid("fullName")} />
      </Field>
      <Field id={id("companyName")} label={t("company")} required error={hint("companyName")}>
        <Input id={id("companyName")} name="companyName" autoComplete="organization" required maxLength={160} aria-invalid={invalid("companyName")} />
      </Field>
      <Field id={id("email")} label={f("email")} required error={hint("email")}>
        <Input id={id("email")} name="email" type="email" inputMode="email" autoComplete="email" required aria-invalid={invalid("email")} />
      </Field>
      <Field id={id("phone")} label={common("phone")} required error={hint("phone")}>
        <Input id={id("phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={invalid("phone")} />
      </Field>
      <Field id={id("budgetUsd")} label={t("budget")} error={hint("budgetUsd")} className="sm:col-span-2">
        <Input id={id("budgetUsd")} name="budgetUsd" type="number" inputMode="decimal" min={0} step="0.01" placeholder="USD" aria-invalid={invalid("budgetUsd")} />
      </Field>
      <Field id={id("message")} label={f("message")} required error={hint("message")} className="sm:col-span-2">
        <Textarea id={id("message")} name="message" required minLength={10} maxLength={4000} aria-invalid={invalid("message")} />
      </Field>

      <div className="flex flex-col gap-3 sm:col-span-2">
        {state.status === "success" ? <FormMessage kind="success">{f("success")}</FormMessage> : null}
        {state.status === "error" ? (
          <FormMessage kind="error">
            {state.retryAfterSec ? f("errors.rateLimited") : state.fields ? f("errors.fields") : f("errors.generic")}
          </FormMessage>
        ) : null}
        <Button type="submit" size="lg" disabled={pending} className="self-start">
          {pending ? f("sending") : f("send")}
        </Button>
      </div>
    </form>
  );
}
