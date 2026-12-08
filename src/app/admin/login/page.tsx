import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { LogoMark } from "@/components/brand/logo-mark";
import { AnimatedLogoView } from "@/components/home/animated-logo";
import { getCurrentUser } from "@/lib/auth-guards";

export const metadata: Metadata = { title: "Sign in" };

/** Only same-site /admin paths are valid post-login destinations (no open redirects). */
function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/admin") && !next.startsWith("//") && !next.includes("\\") ? next : "/admin";
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Left panel: a plain brand-navy background (no photo) with the logo and text centred. */}
      <section className="relative isolate hidden items-center justify-center overflow-hidden bg-[#0b1226] p-12 text-center text-white lg:flex">
        <div
          className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_50%_-10%,rgba(2,132,199,0.22),transparent),radial-gradient(40rem_30rem_at_50%_110%,rgba(217,38,59,0.14),transparent)]"
          aria-hidden
        />
        <div className="flex max-w-md flex-col items-center">
          {/* one logo only: the animated emblem (the plain mark below is for phones, where this panel is hidden) */}
          <AnimatedLogoView name="Timor Plaza" tagline="Dili Central" />
          <h1 className="mt-10 font-display text-5xl leading-[1.05] font-bold tracking-tight">Plaza Admin</h1>
          <p className="mt-4 text-lg text-slate-300 text-pretty">Directory, promotions, leasing, careers and everything behind the Timor Plaza website, in one place.</p>
        </div>
        <p className="absolute inset-x-0 bottom-8 flex items-center justify-center gap-2 px-6 text-sm text-slate-400">
          <ShieldCheck className="size-4 text-emerald" aria-hidden />
          Staff only. Every sign-in and change is recorded in the audit log.
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="size-10" />
            <span className="text-sm font-extrabold tracking-[0.12em] uppercase">Timor Plaza Admin</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
          <p className="mt-1 mb-8 text-sm text-muted">Use your staff account. Accounts are created by a Super Admin.</p>
          <LoginForm next={next} />
        </div>
      </section>
    </div>
  );
}
