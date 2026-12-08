import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";
import { Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/**
 * The shared <Select> hides the native arrow (appearance-none) and draws none of its own,
 * so this wrapper adds a chevron. Same props as <select>.
 */
export function SelectBox({ className, wrapperClassName, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Select className={className} {...props} />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}
