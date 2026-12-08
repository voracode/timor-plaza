import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Soft pills. Brand colours are accents (tinted fill + the theme-aware "ink" text colour). */
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none",
  {
    variants: {
      tone: {
        neutral: "bg-line/70 text-muted",
        crimson: "bg-crimson/10 text-crimson-ink",
        amber: "bg-amber/15 text-amber-ink",
        teal: "bg-teal/10 text-teal-ink",
        ocean: "bg-ocean/10 text-ocean-ink",
        emerald: "bg-emerald/10 text-emerald-ink",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
