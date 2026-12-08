"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage, Honeypot, Input } from "@/components/ui/field";
import { subscribeNewsletter } from "@/server/actions/public";
import { fieldError, useServerForm } from "./use-server-form";

export function NewsletterForm() {
  const t = useTranslations("Newsletter");
  const locale = useLocale();
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useServerForm(subscribeNewsletter);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  const invalid = fieldError(state, "email") !== null;

  return (
    <form ref={formRef} action={action} className="relative flex flex-col gap-3" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <Honeypot />
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-email`} className="sr-only">
          {t("email")}
        </label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder={t("email")}
          aria-invalid={invalid}
          aria-describedby={`${id}-note`}
          className="sm:flex-1"
        />
        <Button type="submit" disabled={pending} className="sm:shrink-0">
          {pending ? t("sending") : t("submit")}
        </Button>
      </div>
      <p id={`${id}-note`} className="text-xs text-muted">
        {t("privacy")}
      </p>
      {state.status === "success" ? <FormMessage kind="success">{t("success")}</FormMessage> : null}
      {state.status === "error" ? (
        <FormMessage kind="error">{state.retryAfterSec ? t("limited") : t("error")}</FormMessage>
      ) : null}
    </form>
  );
}
