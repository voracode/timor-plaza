"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/admin/providers";
import { Button } from "@/components/ui/button";

/**
 * Shows a one-time password with a copy button. The caller keeps it in memory only;
 * once this component is unmounted it cannot be recovered (only reset again).
 */
export function SecretReveal({ title, secret, note }: { title: string; secret: string; note?: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      toast.success("Password copied");
    } catch {
      toast.error("Could not copy automatically. Select the password and copy it by hand.");
    }
  }

  return (
    <div className="rounded-xl border border-amber/50 bg-amber/10 p-4" role="status">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-ink">
        <KeyRound className="size-4" aria-hidden />
        {title}
      </p>
      <p className="mt-1 text-sm text-muted">{note ?? "Copy it now and share it securely. It is shown only once and cannot be viewed again."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-base tracking-wide break-all select-all">{secret}</code>
        <Button variant="outline" size="sm" onClick={copy} aria-label="Copy password">
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
