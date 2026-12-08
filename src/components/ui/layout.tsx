import type { HTMLAttributes, ReactNode } from "react";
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
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-teal-ink uppercase">{eyebrow}</p>
        ) : null}
        <Tag className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</Tag>
        {description ? <p className="mt-2 text-base text-muted text-pretty">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Page header band used at the top of every inner page. */
export function PageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden border-b border-line bg-surface">
      <div className="pointer-events-none absolute -top-10 -right-10 hidden opacity-[0.07] sm:block" aria-hidden>
        <MarkPattern className="size-72" />
      </div>
      <Container className="relative py-12 sm:py-16">
        {eyebrow ? (
          <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-teal-ink uppercase">{eyebrow}</p>
        ) : null}
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
        {description ? <p className="mt-4 max-w-2xl text-lg text-muted text-pretty">{description}</p> : null}
        {children ? <div className="mt-6">{children}</div> : null}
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
