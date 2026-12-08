"use client";

import { ShieldCheck, ShieldOff } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { adminFetch, errorMessage } from "./api";
import { useToast } from "./providers";
import { Card, CardBody, CardHeader } from "./ui";

/** Change password + enable/disable the signed-in user's own two-factor authentication. */
export function SecurityPanel({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const uid = useId();

  // password change
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const next = String(data.get("newPassword") ?? "");
    if (next !== String(data.get("confirm") ?? "")) return setPwError("The new passwords do not match.");
    if (next.length < 12) return setPwError("Use at least 12 characters.");
    setPwBusy(true);
    setPwError(null);
    try {
      await adminFetch("/api/auth/change-password", { method: "POST", body: { currentPassword: String(data.get("currentPassword") ?? ""), newPassword: next, revokeOtherSessions: true } });
      form.reset();
      toast.success("Password changed. Other devices were signed out.");
    } catch (e) {
      setPwError(errorMessage(e));
    } finally {
      setPwBusy(false);
    }
  }

  // two-factor
  const [setup, setSetup] = useState<{ uri: string; backupCodes: string[] } | null>(null);
  const [tfBusy, setTfBusy] = useState(false);
  const [tfError, setTfError] = useState<string | null>(null);

  async function startSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setTfBusy(true);
    setTfError(null);
    try {
      const r = await adminFetch<{ totpURI: string; backupCodes: string[] }>("/api/auth/two-factor/enable", { method: "POST", body: { password } });
      setSetup({ uri: r.totpURI, backupCodes: r.backupCodes });
    } catch (e) {
      setTfError(errorMessage(e));
    } finally {
      setTfBusy(false);
    }
  }

  async function confirmSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setTfBusy(true);
    setTfError(null);
    try {
      await adminFetch("/api/auth/two-factor/verify-totp", { method: "POST", body: { code } });
      toast.success("Two-factor authentication is on.");
      setSetup(null);
      router.refresh();
    } catch {
      setTfError("That code is not valid. Check your authenticator app and try again.");
    } finally {
      setTfBusy(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setTfBusy(true);
    setTfError(null);
    try {
      await adminFetch("/api/auth/two-factor/disable", { method: "POST", body: { password } });
      toast.success("Two-factor authentication is off.");
      router.refresh();
    } catch (e) {
      setTfError(errorMessage(e));
    } finally {
      setTfBusy(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title="Change password" description="Minimum 12 characters. Other devices are signed out." />
        <CardBody>
          <form onSubmit={changePassword} className="space-y-4" noValidate>
            <Field id={`${uid}-cur`} label="Current password" required>
              <Input id={`${uid}-cur`} name="currentPassword" type="password" autoComplete="current-password" required />
            </Field>
            <Field id={`${uid}-new`} label="New password" required>
              <Input id={`${uid}-new`} name="newPassword" type="password" autoComplete="new-password" minLength={12} required />
            </Field>
            <Field id={`${uid}-conf`} label="Repeat new password" required>
              <Input id={`${uid}-conf`} name="confirm" type="password" autoComplete="new-password" required />
            </Field>
            {pwError ? <FormMessage kind="error">{pwError}</FormMessage> : null}
            <Button type="submit" disabled={pwBusy}>
              {pwBusy ? "Saving…" : "Change password"}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Two-factor authentication"
          description="A code from an authenticator app (Google Authenticator, 1Password, Authy…) is asked for after your password."
          actions={twoFactorEnabled ? <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-ink"><ShieldCheck className="size-4" aria-hidden />On</span> : <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted"><ShieldOff className="size-4" aria-hidden />Off</span>}
        />
        <CardBody>
          {setup ? (
            <div className="space-y-5">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
                <li>Scan the QR code with your authenticator app.</li>
                <li>Save the backup codes somewhere safe — each works once if you lose your phone.</li>
                <li>Enter the 6-digit code to finish.</li>
              </ol>
              <div className="flex flex-wrap items-start gap-6">
                <div className="rounded-xl bg-white p-3 shadow-sm">
                  <QRCodeSVG value={setup.uri} size={168} />
                </div>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm">
                  {setup.backupCodes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
              <form onSubmit={confirmSetup} className="flex flex-wrap items-end gap-3" noValidate>
                <Field id={`${uid}-code`} label="6-digit code" className="w-44">
                  <Input id={`${uid}-code`} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className="text-center tracking-[0.3em]" />
                </Field>
                <Button type="submit" disabled={tfBusy}>
                  Turn on
                </Button>
              </form>
              {tfError ? <FormMessage kind="error">{tfError}</FormMessage> : null}
            </div>
          ) : (
            <form onSubmit={twoFactorEnabled ? disable : startSetup} className="space-y-4" noValidate>
              <Field id={`${uid}-tfpw`} label="Confirm with your password" required>
                <Input id={`${uid}-tfpw`} name="password" type="password" autoComplete="current-password" required />
              </Field>
              {tfError ? <FormMessage kind="error">{tfError}</FormMessage> : null}
              <Button type="submit" disabled={tfBusy} variant={twoFactorEnabled ? "outline" : "primary"}>
                {twoFactorEnabled ? "Turn off two-factor" : "Set up two-factor"}
              </Button>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
