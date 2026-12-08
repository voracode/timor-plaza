"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { Button } from "@/components/ui/button";

/** Deletes a tenant after a confirmation. Hidden unless the role holds `tenant:delete`. */
export function DeleteTenantButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const [busy, setBusy] = useState(false);

  if (!can("tenant:delete")) return null;

  async function remove() {
    const ok = await confirm({
      title: `Delete ${name}?`,
      description: "The tenant disappears from the website and its logo file is removed. This cannot be undone. To hide it temporarily, switch it to inactive instead.",
      confirmLabel: "Delete tenant",
      danger: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      await adminFetch(`/api/admin/tenants/${id}`, { method: "DELETE" });
      toast.success(`${name} was deleted.`);
      router.push("/admin/tenants");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" size="md" disabled={busy} onClick={() => void remove()} className="text-crimson-ink">
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
      Delete
    </Button>
  );
}
