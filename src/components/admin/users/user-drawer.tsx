"use client";

import { KeyRound, ShieldOff, Trash2, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { Drawer } from "@/components/admin/drawer";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { StatusBadge } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import type { Role } from "@/generated/prisma/client";
import { ROLE_LABELS } from "@/lib/rbac";
import { RolePicker } from "./role-picker";
import { SecretReveal } from "./secret-reveal";
import { diliMinute, type StaffRow } from "./types";

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-5 first:border-t-0 first:pt-0">
      <h3 className="text-sm font-bold tracking-tight">{title}</h3>
      {description ? <p className="mt-0.5 mb-3 text-sm text-muted">{description}</p> : <div className="mb-3" />}
      {children}
    </section>
  );
}

/**
 * Everything a Super Admin can do to one account. The API also refuses self-lockout (own role,
 * suspension, deletion) and removing the last Super Admin; the controls here are disabled so nobody hits that wall.
 */
export function UserDrawer({ user, currentUserId, onClose }: { user: StaffRow; currentUserId: string; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const uid = useId();

  const canUpdate = can("user:update");
  const canDelete = can("user:delete");
  const isSelf = user.id === currentUserId;

  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<Role>(user.role);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const trimmedName = name.trim();
  const dirty = trimmedName !== user.name || role !== user.role;

  /** Run one action with a busy flag, a toast and a refresh of the list data. */
  async function run(key: string, action: () => Promise<void>, success: string) {
    setBusy(key);
    try {
      await action();
      toast.success(success);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (trimmedName.length < 2) {
      setErrors({ name: "Enter the person's full name" });
      return;
    }
    setErrors({});
    if (role !== user.role && !isSelf) {
      const ok = await confirm({
        title: `Change role to ${ROLE_LABELS[role]}?`,
        description: `${user.name} will be signed out everywhere and gets the new permissions on their next sign-in.`,
        confirmLabel: "Change role",
      });
      if (!ok) return;
    }
    // Only send what changed: the API rejects any role/isActive key on your own account.
    const body: { name?: string; role?: Role } = {};
    if (trimmedName !== user.name) body.name = trimmedName;
    if (role !== user.role && !isSelf) body.role = role;
    if (!Object.keys(body).length) return;

    setBusy("save");
    try {
      await adminFetch(`/api/admin/users/${user.id}`, { method: "PATCH", body });
      toast.success("Changes saved");
      router.refresh();
    } catch (e) {
      if (e instanceof AdminApiError && Object.keys(e.fields).length) {
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0] ?? "Invalid"])));
      }
      setFormError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function toggleActive() {
    const suspending = user.isActive;
    if (suspending) {
      const ok = await confirm({
        title: `Suspend ${user.name}?`,
        description: "They are signed out everywhere right away and cannot sign in until you reactivate the account. Their history stays in the audit log.",
        confirmLabel: "Suspend",
        danger: true,
      });
      if (!ok) return;
    }
    await run(
      "active",
      () => adminFetch(`/api/admin/users/${user.id}`, { method: "PATCH", body: { isActive: !suspending } }),
      suspending ? `${user.name} is suspended` : `${user.name} can sign in again`,
    );
  }

  async function resetPassword() {
    const ok = await confirm({
      title: `Reset password for ${user.name}?`,
      description: "A new temporary password is generated and shown once. The old password stops working and they are signed out everywhere.",
      confirmLabel: "Reset password",
      danger: true,
    });
    if (!ok) return;
    setTempPassword(null);
    await run(
      "reset",
      async () => {
        const result = await adminFetch<{ temporaryPassword: string }>(`/api/admin/users/${user.id}/reset-password`, { method: "POST" });
        setTempPassword(result.temporaryPassword);
      },
      "Password reset",
    );
  }

  async function disableTwoFactor() {
    const ok = await confirm({
      title: `Turn off two-factor for ${user.name}?`,
      description: "Do this only for a lost authenticator, after verifying who is asking. They are signed out everywhere and can enrol a new device after signing in.",
      confirmLabel: "Turn off 2FA",
      danger: true,
    });
    if (!ok) return;
    await run("2fa", () => adminFetch(`/api/admin/users/${user.id}/disable-2fa`, { method: "POST" }), "Two-factor authentication turned off");
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete ${user.name}?`,
      description: "This permanently removes the account and cannot be undone. Accounts with recorded activity cannot be deleted: suspend them instead.",
      confirmLabel: "Delete account",
      danger: true,
    });
    if (!ok) return;
    setBusy("delete");
    try {
      await adminFetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      toast.success(`${user.name} was deleted`);
      router.refresh();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const anyBusy = busy !== null;
  const selfNote = "This is your own account. Use Account & security for your password and two-factor, and ask another Super Admin to change your access.";

  return (
    <Drawer
      open
      onClose={onClose}
      title={user.name}
      description={user.email}
      width="max-w-2xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone="ocean">{ROLE_LABELS[user.role]}</Badge>
        <StatusBadge status={user.isActive ? "ACTIVE" : "SUSPENDED"} />
        <Badge tone={user.twoFactorEnabled ? "emerald" : "amber"}>{user.twoFactorEnabled ? "2FA on" : "2FA off"}</Badge>
        {isSelf ? <Badge tone="teal">You</Badge> : null}
      </div>
      <dl className="mb-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Last sign-in (Dili)</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{user.lastLoginAt ? diliMinute(user.lastLoginAt) : "Never"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Account created (Dili)</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{diliMinute(user.createdAt)}</dd>
        </div>
      </dl>

      {isSelf ? <p className="mb-5 rounded-xl border border-line bg-background p-3 text-sm text-muted">{selfNote}</p> : null}

      <Section title="Profile and role" description="Role changes take effect immediately and sign the person out everywhere.">
        <form onSubmit={saveProfile} noValidate className="space-y-4">
          {formError && !Object.values(errors).some(Boolean) ? <FormMessage kind="error">{formError}</FormMessage> : null}
          <Field id={`${uid}-name`} label="Full name" required error={errors.name}>
            <Input id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} disabled={!canUpdate} maxLength={120} aria-invalid={Boolean(errors.name)} />
          </Field>
          <RolePicker
            id={`${uid}-role`}
            value={role}
            onChange={setRole}
            disabled={!canUpdate || isSelf}
            error={errors.role}
            hint={isSelf ? "You cannot change your own role." : undefined}
          />
          {canUpdate ? (
            <div className="flex justify-end gap-2">
              {dirty ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setName(user.name);
                    setRole(user.role);
                    setErrors({});
                    setFormError(null);
                  }}
                  disabled={anyBusy}
                >
                  Discard
                </Button>
              ) : null}
              <Button type="submit" disabled={!dirty || anyBusy}>
                {busy === "save" ? "Saving…" : "Save changes"}
              </Button>
            </div>
          ) : null}
        </form>
      </Section>

      {canUpdate ? (
        <Section title="Access" description={user.isActive ? "Suspend to block sign-in without deleting anything." : "This account is suspended and cannot sign in."}>
          <Button variant={user.isActive ? "outline" : "primary"} onClick={toggleActive} disabled={anyBusy || isSelf}>
            {user.isActive ? <UserX className="size-4" aria-hidden /> : <UserCheck className="size-4" aria-hidden />}
            {busy === "active" ? "Working…" : user.isActive ? "Suspend account" : "Reactivate account"}
          </Button>
          {isSelf ? <p className="mt-2 text-xs text-muted">You cannot suspend your own account.</p> : null}
        </Section>
      ) : null}

      {canUpdate ? (
        <Section title="Sign-in security" description="For forgotten passwords and lost authenticators.">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={resetPassword} disabled={anyBusy || isSelf}>
              <KeyRound className="size-4" aria-hidden />
              {busy === "reset" ? "Resetting…" : "Reset password"}
            </Button>
            {user.twoFactorEnabled ? (
              <Button variant="outline" onClick={disableTwoFactor} disabled={anyBusy || isSelf}>
                <ShieldOff className="size-4" aria-hidden />
                {busy === "2fa" ? "Working…" : "Turn off 2FA"}
              </Button>
            ) : null}
          </div>
          {isSelf ? <p className="mt-2 text-xs text-muted">Manage your own password and 2FA under Account &amp; security.</p> : null}
          {tempPassword ? (
            <div className="mt-4">
              <SecretReveal title="Temporary password" secret={tempPassword} />
            </div>
          ) : null}
        </Section>
      ) : null}

      {canDelete ? (
        <Section title="Delete account" description="Permanent. Anyone who has acted in the panel cannot be deleted because the audit log must keep its author: suspend them instead.">
          <Button variant="accent" onClick={remove} disabled={anyBusy || isSelf}>
            <Trash2 className="size-4" aria-hidden />
            {busy === "delete" ? "Deleting…" : "Delete account"}
          </Button>
          {isSelf ? <p className="mt-2 text-xs text-muted">You cannot delete your own account.</p> : null}
        </Section>
      ) : null}
    </Drawer>
  );
}
