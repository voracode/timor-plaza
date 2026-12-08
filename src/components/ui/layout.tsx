import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import type { HTMLAttributes, ReactNode } from "react";
import { AnimatedLogo } from "@/components/home/animated-logo";
import { PHOTOS, type PhotoKey } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)} {...props} />;
}

/** Page section with vertical rhythm. `tone="alt"` gives a subtly different band. */
export function Section({
  className,
  tone = "base",
  ...props
}: HTMLAttributes<HTMLElement> & { tone?: "base" | "alt" }) {
  return (
    <section
      className={cn("py-12 sm:py-16", tone === "alt" && "border-y border-line bg-surface", className)}
      {...props}
    />
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  as: Tag = "h2",
  size = "md",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  /** `xl` is for the big editorial section openers on the home page. */
  size?: "md" | "xl";
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className={size === "xl" ? "max-w-3xl" : "max-w-2xl"}>
        {eyebrow ? (
          <p className="mb-3 flex items-center gap-2.5 text-xs font-bold tracking-[0.18em] text-teal-ink uppercase">
            <span className="flex gap-0.5" aria-hidden>
              <span className="size-2 bg-mark-red" />
              <span className="size-2 bg-mark-orange" />
              <span className="size-2 bg-mark-yellow" />
            </span>
            {eyebrow}
          </p>
        ) : null}
        <Tag
          className={cn(
            "font-display font-bold tracking-tight text-balance",
            size === "xl" ? "text-4xl leading-[1.05] sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl",
          )}
        >
          {title}
        </Tag>
        {description ? <p className="mt-3 text-base text-muted text-pretty sm:text-lg">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/**
 * Page header band used at the top of every inner page. Same language as the home hero:
 * a photograph under a navy fade, glass eyebrow pill, serif headline. Always dark, so white
 * text is legible in both colour schemes.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  photo = "mall",
  back,
  emblem,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  photo?: PhotoKey;
  /** "← Back to …" link shown above the eyebrow (detail pages). */
  back?: { href: string; label: string };
  /** Right-hand emblem. Default: the animated logo. Pass a node to replace it (e.g. a tenant's logo) or `null` for none. */
  emblem?: ReactNode;
  children?: ReactNode;
}) {
  const { src, position } = PHOTOS[photo];
  const mark = emblem === undefined ? <AnimatedLogo compact /> : emblem;
  return (
    <div data-hero-dark className="group/hero relative isolate overflow-hidden bg-slate-deep text-white">
      <Image src={src} alt="" fill priority sizes="100vw" quality={70} className="-z-20 object-cover" style={{ objectPosition: position }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/90 to-slate-deep/45 max-lg:to-slate-deep/70" aria-hidden />
      <Container className="relative py-14 sm:py-20">
        {/* Emblem (the animated logo, compact): right edge on the content grid, centred vertically. */}
        {mark ? (
          <div className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 sm:right-6 lg:right-8 lg:block">
            <div className="pointer-events-auto">{mark}</div>
          </div>
        ) : null}
        {back ? (
          <Link href={back.href} className="mb-6 flex w-fit items-center gap-2 text-sm font-semibold text-slate-300 transition-colors hover:text-white">
            <ArrowLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="mb-5 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-[0.14em] uppercase backdrop-blur">{eyebrow}</p>
        ) : null}
        <h1 className="max-w-3xl font-display text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">{title}</h1>
        {description ? <p className="mt-5 max-w-2xl text-lg text-slate-200 text-pretty">{description}</p> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </Container>
    </div>
  );
}

/** Decorative six-square grid from the logo. */
export function MarkPattern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 316 316" className={className} aria-hidden focusable="false">
      <rect x="0" y="0" width="100" height="100" fill="var(--color-mark-red)" />
      <rect x="108" y="0" width="100" height="100" fill="var(--color-mark-orange)" />
      <rect x="216" y="0" width="100" height="100" fill="var(--color-mark-yellow)" />
      <rect x="108" y="108" width="100" height="100" fill="var(--color-mark-green)" />
      <rect x="216" y="108" width="100" height="100" fill="var(--color-mark-lime)" />
      <rect x="108" y="216" width="100" height="100" fill="var(--color-mark-blue)" />
    </svg>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
      {icon ? <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-line/60 text-muted">{icon}</div> : null}
      <p className="text-lg font-semibold">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-md text-muted text-pretty">{body}</p> : null}
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}
