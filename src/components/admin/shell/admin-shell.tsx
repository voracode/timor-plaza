"use client";

import { ExternalLink, KeyRound, LogOut, Menu, Monitor, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { useMinuteNow } from "@/hooks/use-minute-now";
import { DILI_TIME_ZONE } from "@/lib/format";
import type { Permission } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { adminFetch } from "../api";
import { ADMIN_NAV, activeHref } from "./nav";

// ─── Theme (light / dark / system) ───────────────────────────────────────────

type Theme = "light" | "dark" | "system";
const THEME_KEY = "tp-admin-theme";
const themeListeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

function setTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* private mode: the choice just lasts for this page */
  }
  applyTheme(theme);
  themeListeners.forEach((l) => l());
}

const subscribeTheme = (l: () => void) => {
  themeListeners.add(l);
  return () => void themeListeners.delete(l);
};

function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as Theme);
  const order: Theme[] = ["system", "light", "dark"];
  const next = order[(order.indexOf(theme) + 1) % order.length]!;
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <button type="button" onClick={() => setTheme(next)} aria-label={`Theme: ${theme}. Switch to ${next}`} title={`Theme: ${theme}`} className="flex size-10 items-center justify-center rounded-full border border-line bg-surface hover:bg-line/60">
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

// ─── Live Asia/Dili clock ────────────────────────────────────────────────────

function DiliClock() {
  const now = useMinuteNow();
  if (!now) return <span className="hidden h-5 w-40 sm:block" aria-hidden />;
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: DILI_TIME_ZONE }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: DILI_TIME_ZONE }).format(now);
  return (
    <p className="hidden items-center gap-2 text-sm sm:flex" title="Asia/Dili (UTC+9)">
      <span className="font-semibold tabular-nums">{time}</span>
      <span className="text-muted">
        {date} · Dili
      </span>
    </p>
  );
}

// ─── Shell ───────────────────────────────────────────────────────────────────

export interface ShellUser {
  name: string;
  email: string;
  roleLabel: string;
}

export function AdminShell({ user, permissions, children }: { user: ShellUser; permissions: readonly Permission[]; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the mobile drawer and user menu on navigation (derived during render, not in an effect).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
    if (menu) setMenu(false);
  }

  useEffect(() => {
    if (!open && !menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, menu]);

  const allowed = new Set(permissions);
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.anyOf.some((p) => allowed.has(p))) })).filter((g) => g.items.length > 0);
  const active = activeHref(pathname, groups.flatMap((g) => g.items.map((i) => i.href)));

  async function signOut() {
    try {
      await adminFetch("/api/auth/sign-out", { method: "POST", body: {} });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const initials = user.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const nav = (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-6">
      {groups.map((group) => (
        <div key={group.label} className="mt-6 first:mt-2">
          <p className="mb-1.5 px-3 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active === href ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors", active === href ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white")}
                >
                  <Icon className="size-[1.15rem] shrink-0" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-3 px-5 py-5 text-white">
      <LogoMark className="size-9" />
      <span className="leading-none">
        <span className="block text-sm font-extrabold tracking-[0.12em] uppercase">Timor Plaza</span>
        <span className="mt-1 block text-[11px] font-medium tracking-[0.18em] text-slate-400 uppercase">Admin</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#admin-main" className="sr-only z-[70] rounded-full bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>

      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-slate-deep lg:flex">
        {brand}
        {nav}
        <Link href="/en" target="_blank" className="mx-3 mb-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
          <ExternalLink className="size-4" aria-hidden />
          View website
        </Link>
      </aside>

      {/* mobile drawer */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-slate-deep/60 backdrop-blur-sm" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-slate-deep shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex size-9 items-center justify-center rounded-full text-white hover:bg-white/10">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-background/90 px-4 backdrop-blur-md sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="flex size-10 items-center justify-center rounded-full border border-line bg-surface lg:hidden">
            <Menu className="size-5" aria-hidden />
          </button>
          <DiliClock />
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <div className="relative">
              <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="menu" className="flex h-10 items-center gap-2.5 rounded-full border border-line bg-surface py-1 pr-3 pl-1 hover:bg-line/60">
                <span className="flex size-8 items-center justify-center rounded-full bg-slate-deep text-xs font-bold text-white">{initials}</span>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[10rem] truncate text-sm font-semibold">{user.name}</span>
                  <span className="block text-[11px] text-muted">{user.roleLabel}</span>
                </span>
              </button>
              {menu ? (
                <>
                  <button type="button" aria-label="Close menu" onClick={() => setMenu(false)} className="fixed inset-0 z-40 cursor-default" />
                  <div role="menu" className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 shadow-2xl">
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                      <p className="mt-1 text-xs font-medium text-ocean-ink">{user.roleLabel}</p>
                    </div>
                    <hr className="my-1 border-line" />
                    <Link role="menuitem" href="/admin/account" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-line/60">
                      <KeyRound className="size-4" aria-hidden />
                      Account & security
                    </Link>
                    <button type="button" role="menuitem" onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-crimson-ink hover:bg-crimson/10">
                      <LogOut className="size-4" aria-hidden />
                      Sign out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main id="admin-main" className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
