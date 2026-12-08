"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible modal on the native <dialog>: focus is trapped and returned,
 * Esc closes it, the page behind is inert. Clicking the backdrop closes too.
 */
export function Modal({
  open,
  onClose,
  label,
  closeLabel,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the dialog. */
  label: string;
  closeLabel: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() focuses the first focusable element (the close button). React's autoFocus
      // fires before the dialog is shown, so ask for focus explicitly: mark an element data-autofocus.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the backdrop
      }}
      className={cn(
        "m-auto w-[min(92vw,56rem)] overflow-hidden rounded-card border border-line bg-surface p-0 text-foreground shadow-2xl backdrop:bg-slate-deep/70 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      {open ? (
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-full bg-background/80 text-foreground shadow hover:bg-background"
          >
            <X className="size-5" aria-hidden />
          </button>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
