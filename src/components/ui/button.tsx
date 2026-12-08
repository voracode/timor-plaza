import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Button styles as a function, so the same look applies to <button>, <a> and
 * next-intl <Link>:  <Link className={buttonVariants({ variant: "outline" })} />
 */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        // foreground/background swap with the theme, so contrast holds in light and dark
        primary: "bg-foreground text-background hover:opacity-90",
        accent: "bg-crimson text-white hover:bg-crimson-ink hover:text-background",
        outline: "border border-line bg-surface text-foreground hover:bg-line/60",
        ghost: "text-foreground hover:bg-line/60",
        whatsapp: "bg-emerald text-slate-deep hover:brightness-110",
        // Over photography (hero / page banners). Gradient ends keep white text >= 4.5:1.
        hero: "bg-gradient-to-r from-[#d9263b] to-[#d9480f] text-white shadow-lg shadow-[#d9263b]/30 hover:brightness-110",
        glass: "border border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-6 text-sm",
        lg: "h-12 px-8 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
