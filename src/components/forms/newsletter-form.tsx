"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage, Honeypot, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { subscribeNewsletter } from "@/server/actions/public";
import { fieldError, useServerForm } from "./use-server-form";

export function NewsletterForm({ tone = "default" }: { tone?: "default" | "dark" }) {
  const dark = tone === "dark";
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
          className={cn("sm:flex-1", dark && "border-white/25 bg-white/10 text-white placeholder:text-slate-400 focus-visible:border-white")}
        />
        <Button type="submit" disabled={pending} variant={dark ? "hero" : "primary"} className="sm:shrink-0">
          {pending ? t("sending") : t("submit")}
        </Button>
      </div>
      <p id={`${id}-note`} className={cn("text-xs", dark ? "text-slate-300" : "text-muted")}>
        {t("privacy")}
      </p>
      {state.status === "success" ? (
        dark ? (
          <p role="status" className="rounded-xl border border-emerald/50 bg-emerald/15 px-4 py-3 text-sm font-medium text-emerald-200">
            {t("success")}
          </p>
        ) : (
          <FormMessage kind="success">{t("success")}</FormMessage>
        )
      ) : null}
      {state.status === "error" ? (
        dark ? (
          <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200">
            {state.retryAfterSec ? t("limited") : t("error")}
          </p>
        ) : (
          <FormMessage kind="error">{state.retryAfterSec ? t("limited") : t("error")}</FormMessage>
        )
      ) : null}
    </form>
  );
}
