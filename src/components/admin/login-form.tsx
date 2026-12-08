"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { adminFetch, AdminApiError } from "./api";

type Step = "credentials" | "code";

/**
 * Staff sign-in against Better Auth (`/api/auth/sign-in/email`). Accounts with two-factor
 * authentication answer with `twoFactorRedirect`, which switches to the code step
 * (authenticator code or a one-time backup code).
 */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const uid = useId();
  const [step, setStep] = useState<Step>("credentials");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useBackup, setUseBackup] = useState(false);

  function fail(e: unknown) {
    if (e instanceof AdminApiError) {
      if (e.status === 429) setError("Too many attempts. Please wait a minute and try again.");
      else if (e.status === 403) setError("This account has been suspended. Contact a Super Admin.");
      else if (step === "credentials") setError("Email or password is incorrect.");
      else setError("That code is not valid. Check it and try again.");
    } else {
      setError("Something went wrong. Please try again.");
    }
  }

  function done() {
    router.replace(next);
    router.refresh();
  }

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const result = await adminFetch<{ twoFactorRedirect?: boolean }>("/api/auth/sign-in/email", {
        method: "POST",
        body: { email: String(data.get("email") ?? "").trim(), password: String(data.get("password") ?? "") },
      });
      if (result?.twoFactorRedirect) {
        setStep("code");
        setBusy(false);
        return;
      }
      done();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setBusy(true);
    setError(null);
    try {
      await adminFetch(useBackup ? "/api/auth/two-factor/verify-backup-code" : "/api/auth/two-factor/verify-totp", { method: "POST", body: { code } });
      done();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  if (step === "code") {
    return (
      <form onSubmit={submitCode} className="space-y-5" noValidate>
        <p className="text-sm text-muted">{useBackup ? "Enter one of your one-time backup codes." : "Enter the 6-digit code from your authenticator app."}</p>
        <Field id={`${uid}-code`} label={useBackup ? "Backup code" : "Authentication code"} required>
          <Input id={`${uid}-code`} name="code" inputMode={useBackup ? "text" : "numeric"} autoComplete="one-time-code" autoFocus required maxLength={useBackup ? 24 : 6} className="text-center text-xl tracking-[0.3em]" />
        </Field>
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}
        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
          Verify and sign in
        </Button>
        <button type="button" onClick={() => { setUseBackup((v) => !v); setError(null); }} className="block w-full text-center text-sm font-medium text-ocean-ink hover:underline">
          {useBackup ? "Use my authenticator app" : "Use a backup code instead"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submitCredentials} className="space-y-5" noValidate>
      <Field id={`${uid}-email`} label="Email address" required>
        <Input id={`${uid}-email`} name="email" type="email" autoComplete="username" autoFocus required />
      </Field>
      <Field id={`${uid}-password`} label="Password" required>
        <Input id={`${uid}-password`} name="password" type="password" autoComplete="current-password" required />
      </Field>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <Button type="submit" size="lg" disabled={busy} className="w-full">
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
        Sign in
      </Button>
    </form>
  );
}
