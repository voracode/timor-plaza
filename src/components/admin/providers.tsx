"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import type { Permission } from "@/lib/rbac";
import { cn } from "@/lib/utils";

// ─── Permissions (what the signed-in role may do; the server re-checks every call) ───

const PermissionsContext = createContext<ReadonlySet<Permission>>(new Set());

/** `useCan()("tenant:create")` — hide controls the role may not use. UI hint only; the API enforces. */
export function useCan() {
  const set = useContext(PermissionsContext);
  return useCallback((permission: Permission | readonly Permission[]) => (Array.isArray(permission) ? permission.some((p) => set.has(p)) : set.has(permission as Permission)), [set]);
}

export function Can({ permission, children, fallback = null }: { permission: Permission | readonly Permission[]; children: ReactNode; fallback?: ReactNode }) {
  const can = useCan();
  return <>{can(permission) ? children : fallback}</>;
}

// ─── Toasts ──────────────────────────────────────────────────────────────────

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <AdminProviders>");
  return api;
}

const TOAST_STYLE: Record<ToastKind, { icon: typeof Info; classes: string }> = {
  success: { icon: CheckCircle2, classes: "border-emerald/40 bg-surface text-foreground [&_svg]:text-emerald" },
  error: { icon: AlertTriangle, classes: "border-crimson/50 bg-surface text-foreground [&_svg]:text-crimson" },
  info: { icon: Info, classes: "border-ocean/40 bg-surface text-foreground [&_svg]:text-ocean" },
};

// ─── Confirm dialog ──────────────────────────────────────────────────────────

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  /** Destructive actions render the confirm button in red. */
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

/** `if (await confirm({ title: "Delete tenant?", danger: true })) …` */
export function useConfirm(): ConfirmFn {
  const fn = useContext(ConfirmContext);
  if (!fn) throw new Error("useConfirm must be used inside <AdminProviders>");
  return fn;
}

export function AdminProviders({ permissions, children }: { permissions: readonly Permission[]; children: ReactNode }) {
  const permissionSet = useMemo(() => new Set(permissions), [permissions]);

  // toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, kind, message }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === "error" ? 7000 : 4000);
  }, []);
  const toastApi = useMemo<ToastApi>(() => ({ success: (m) => push("success", m), error: (m) => push("error", m), info: (m) => push("info", m) }), [push]);

  // confirm
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const confirm = useCallback<ConfirmFn>((options) => new Promise<boolean>((resolve) => setPending({ options, resolve })), []);
  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <PermissionsContext.Provider value={permissionSet}>
      <ToastContext.Provider value={toastApi}>
        <ConfirmContext.Provider value={confirm}>
          {children}

          <div className="pointer-events-none fixed top-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" role="region" aria-label="Notifications">
            {toasts.map((t) => {
              const { icon: Icon, classes } = TOAST_STYLE[t.kind];
              return (
                <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className={cn("pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl", classes)}>
                  <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
                  <p className="flex-1 font-medium">{t.message}</p>
                  <button type="button" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))} aria-label="Dismiss" className="text-muted hover:text-foreground">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>

          <Modal open={pending !== null} onClose={() => settle(false)} label={pending?.options.title ?? "Confirm"} closeLabel="Cancel" className="w-[min(92vw,28rem)]">
            {pending ? (
              <div className="p-6">
                <h2 className="pr-8 text-lg font-bold tracking-tight">{pending.options.title}</h2>
                {pending.options.description ? <div className="mt-2 text-sm text-muted">{pending.options.description}</div> : null}
                <div className="mt-6 flex justify-end gap-2">
                  <button type="button" onClick={() => settle(false)} className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:bg-line/60">
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-autofocus
                    onClick={() => settle(true)}
                    className={cn("h-10 rounded-full px-5 text-sm font-semibold text-white", pending.options.danger ? "bg-crimson hover:brightness-110" : "bg-ocean hover:brightness-110")}
                  >
                    {pending.options.confirmLabel ?? (pending.options.danger ? "Delete" : "Confirm")}
                  </button>
                </div>
              </div>
            ) : null}
          </Modal>
        </ConfirmContext.Provider>
      </ToastContext.Provider>
    </PermissionsContext.Provider>
  );
}
