"use client";

import { Dices, Eye, EyeOff, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { Drawer } from "@/components/admin/drawer";
import { Can, useToast } from "@/components/admin/providers";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import type { Role } from "@/generated/prisma/client";
import { generateStrongPassword, passwordProblem } from "./password";
import { RolePicker } from "./role-picker";
import { SecretReveal } from "./secret-reveal";
import type { StaffRow } from "./types";

/** "Add staff" button (only for roles holding `user:create`) that opens the create-account drawer. */
export function AddStaffButton() {
  const [open, setOpen] = useState(false);
  return (
    <Can permission="user:create">
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="size-4" aria-hidden />
        Add staff
      </Button>
      {open ? <AddStaffDrawer onClose={() => setOpen(false)} /> : null}
    </Can>
  );
}

const FORM_ID = "add-staff-form";

function AddStaffDrawer({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const uid = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // Least privilege by default: the creator must consciously grant more.
  const [role, setRole] = useState<Role>("VIEWER_AUDITOR");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null);

  function generate() {
    setPassword(generateStrongPassword());
    setShowPassword(true);
    setErrors((e) => ({ ...e, password: "" }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Enter the person's full name";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid e-mail address";
    if (password) {
      const problem = passwordProblem(password);
      if (problem) next.password = problem;
    }
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const result = await adminFetch<{ user: StaffRow; temporaryPassword?: string }>("/api/admin/users", {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), role, ...(password ? { password } : {}) },
      });
      toast.success(`Account created for ${result.user.name}`);
      setCreated({ name: result.user.name, email: result.user.email, password: password || result.temporaryPassword || "" });
      router.refresh();
    } catch (e) {
      if (e instanceof AdminApiError && Object.keys(e.fields).length) {
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0] ?? "Invalid"])));
      }
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    return (
      <Drawer
        open
        onClose={onClose}
        title="Account created"
        description={`${created.name} (${created.email}) can sign in now.`}
        footer={<Button onClick={onClose}>Done</Button>}
      >
        <div className="space-y-4">
          {created.password ? (
            <SecretReveal title="Initial password" secret={created.password} />
          ) : null}
          <p className="text-sm text-muted">
            Ask them to change this password after their first sign-in (Account &amp; security) and to turn on two-factor authentication.
          </p>
        </div>
      </Drawer>
    );
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="Add staff member"
      description="Creates a sign-in for the admin panel. There is no public sign-up."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={busy}>
            {busy ? "Creating…" : "Create account"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-5">
        {formError && !Object.values(errors).some(Boolean) ? <FormMessage kind="error">{formError}</FormMessage> : null}

        <Field id={`${uid}-name`} label="Full name" required error={errors.name}>
          <Input id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={120} aria-invalid={Boolean(errors.name)} />
        </Field>

        <Field id={`${uid}-email`} label="E-mail" required error={errors.email} hint="This is their sign-in name.">
          <Input id={`${uid}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" maxLength={254} aria-invalid={Boolean(errors.email)} />
        </Field>

        <RolePicker id={`${uid}-role`} value={role} onChange={setRole} error={errors.role} />

        <Field
          id={`${uid}-password`}
          label="Initial password"
          error={errors.password}
          hint="At least 12 characters with upper- and lower-case letters and a digit. Leave empty and the server generates one and shows it once."
        >
          <div className="flex gap-2">
            <Input
              id={`${uid}-password`}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              spellCheck={false}
              className="font-mono"
              aria-invalid={Boolean(errors.password)}
            />
            <Button variant="outline" size="icon" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </Button>
          </div>
        </Field>
        <Button variant="outline" size="sm" onClick={generate}>
          <Dices className="size-4" aria-hidden />
          Generate strong password
        </Button>
        {password && showPassword ? <SecretReveal title="Copy this password before you create the account" secret={password} note="You will see it once more after the account is created, then never again." /> : null}
      </form>
    </Drawer>
  );
}
