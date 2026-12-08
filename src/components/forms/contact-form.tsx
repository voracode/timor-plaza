"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Honeypot, Input, Select, Textarea } from "@/components/ui/field";
import { submitContact } from "@/server/actions/public";
import { fieldError, useServerForm } from "./use-server-form";

const DEPARTMENTS = ["GENERAL", "LEASING", "MARKETING_EVENTS", "HOTEL", "CENTRE_MANAGEMENT", "HR"] as const;

/** Multi-department contact form (Server Action: works without JavaScript, validated on the server). */
export function ContactForm() {
  const t = useTranslations("ContactForm");
  const locale = useLocale();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useServerForm(submitContact);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  const invalid = (name: string) => fieldError(state, name) !== null;
  const id = (name: string) => `${uid}-${name}`;
  // Server messages are English; show a localised hint instead and mark the field.
  const hint = (name: string) => (invalid(name) ? t("errors.fields") : null);

  return (
    <form ref={formRef} action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="type" value="CONTACT" />
      <Honeypot />

      <Field id={id("department")} label={t("department")} className="sm:col-span-2">
        <Select id={id("department")} name="department" defaultValue="GENERAL">
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {t(`departments.${d}`)}
            </option>
          ))}
        </Select>
      </Field>

      <Field id={id("fullName")} label={t("fullName")} required error={hint("fullName")}>
        <Input id={id("fullName")} name="fullName" autoComplete="name" required maxLength={120} aria-invalid={invalid("fullName")} />
      </Field>
      <Field id={id("email")} label={t("email")} required error={hint("email")}>
        <Input id={id("email")} name="email" type="email" inputMode="email" autoComplete="email" required aria-invalid={invalid("email")} />
      </Field>
      <Field id={id("phone")} label={t("phone")} error={hint("phone")}>
        <Input id={id("phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" aria-invalid={invalid("phone")} />
      </Field>
      <Field id={id("companyName")} label={t("company")} error={hint("companyName")}>
        <Input id={id("companyName")} name="companyName" autoComplete="organization" maxLength={160} aria-invalid={invalid("companyName")} />
      </Field>
      <Field id={id("message")} label={t("message")} required error={hint("message")} className="sm:col-span-2">
        <Textarea id={id("message")} name="message" required minLength={10} maxLength={4000} aria-invalid={invalid("message")} />
      </Field>

      <div className="flex flex-col gap-3 sm:col-span-2">
        {state.status === "success" ? <FormMessage kind="success">{t("success")}</FormMessage> : null}
        {state.status === "error" ? (
          <FormMessage kind="error">
            {state.retryAfterSec ? t("errors.rateLimited") : state.fields ? t("errors.fields") : t("errors.generic")}
          </FormMessage>
        ) : null}
        <Button type="submit" size="lg" disabled={pending} className="self-start">
          {pending ? t("sending") : t("send")}
        </Button>
      </div>
    </form>
  );
}
