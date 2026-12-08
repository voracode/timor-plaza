"use client";

import { Check, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useToast } from "@/components/admin/providers";
import { Card, CardBody, CardHeader } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { diliMinute } from "@/components/admin/users/types";
import type { SettingKey } from "@/lib/validation/admin";
import type { SettingMeta } from "./types";

/** What a card's `build` returns: the request body, the tidied form state, and any client-side errors by field. */
export interface BuildResult<T> {
  payload: unknown;
  normalized: T;
  /** Keyed like the API's `fields` (top-level key of the setting), so both sources show in the same place. */
  errors: Record<string, string>;
}

/**
 * State + saving for one setting card. Each card owns its form state and saves on its own with
 * PUT /api/admin/settings/[key]; the whole value is replaced, so `build` must always produce the full object.
 */
export function useSettingForm<T>(settingKey: SettingKey, initial: T, build: (state: T) => BuildResult<T>) {
  const router = useRouter();
  const toast = useToast();
  const can = useCan();

  const [state, setState] = useState<T>(initial);
  const [saved, setSaved] = useState<T>(initial);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const dirty = JSON.stringify(state) !== JSON.stringify(saved);

  /** Merge `patch` into the form; clears the errors of those fields (and of `errorKey`, when the API groups them under another name). */
  function update(patch: Partial<T>, errorKey?: string) {
    setState((s) => ({ ...s, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(patch)) delete next[key];
      if (errorKey) delete next[errorKey];
      return next;
    });
  }

  function reset() {
    setState(saved);
    setErrors({});
    setFormError(null);
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setFormError(null);
    const result = build(state);
    if (Object.keys(result.errors).length) {
      setErrors(result.errors);
      setFormError("Some fields need attention. Fix them and save again.");
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await adminFetch(`/api/admin/settings/${settingKey}`, { method: "PUT", body: result.payload });
      setState(result.normalized);
      setSaved(result.normalized);
      toast.success("Settings saved. The public site updates within moments.");
      router.refresh();
    } catch (e) {
      if (e instanceof AdminApiError && Object.keys(e.fields).length) {
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0] ?? "Invalid"])));
      }
      setFormError(errorMessage(e));
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return { state, update, dirty, reset, submit, saving, errors, formError, canEdit: can("settings:update") };
}

export type SettingForm<T> = ReturnType<typeof useSettingForm<T>>;

/** Card chrome shared by every setting: title, "saved / default" badge, sticky-ish action row, read-only handling. */
export function SettingCard<T>({
  id,
  title,
  description,
  meta,
  form,
  children,
}: {
  id: string;
  title: string;
  description: ReactNode;
  meta: SettingMeta;
  form: SettingForm<T>;
  children: ReactNode;
}) {
  const { canEdit, dirty, saving, formError } = form;

  return (
    <Card className="scroll-mt-24" id={id}>
      <CardHeader
        title={title}
        description={description}
        actions={
          meta.stored ? (
            <Badge tone="emerald">Saved</Badge>
          ) : (
            <Badge tone="amber">Using defaults</Badge>
          )
        }
      />
      <form onSubmit={form.submit} noValidate>
        <CardBody className="space-y-5">
          {!meta.valid ? <FormMessage kind="error">The stored value is not valid, so the defaults are shown. Saving replaces it.</FormMessage> : null}
          {!meta.stored && meta.valid ? <p className="text-sm text-muted">Nothing is saved yet: the site uses the built-in defaults shown here. Save to make them editable settings.</p> : null}
          {!canEdit ? (
            <p className="flex items-center gap-2 rounded-xl border border-line bg-background px-3 py-2 text-sm text-muted">
              <Lock className="size-4 shrink-0" aria-hidden />
              Read-only. Only a Super Admin can change settings.
            </p>
          ) : null}
          {formError ? <FormMessage kind="error">{formError}</FormMessage> : null}
          <fieldset disabled={!canEdit || saving} className="m-0 min-w-0 space-y-5 border-0 p-0">
            <legend className="sr-only">{title}</legend>
            {children}
          </fieldset>
        </CardBody>
        {canEdit ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
            <p className="text-xs text-muted" aria-live="polite">
              {dirty ? <span className="font-semibold text-amber-ink">Unsaved changes</span> : meta.updatedAt ? `Last saved ${diliMinute(meta.updatedAt)} Dili time` : "Not saved yet"}
            </p>
            <div className="flex items-center gap-2">
              {dirty ? (
                <Button variant="ghost" size="sm" onClick={form.reset} disabled={saving}>
                  Discard
                </Button>
              ) : null}
              <Button type="submit" size="sm" disabled={saving || (!dirty && meta.stored)}>
                {saving ? "Saving…" : !dirty && meta.stored ? <><Check className="size-4" aria-hidden />Saved</> : "Save"}
              </Button>
            </div>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
