import Image from "next/image";
import { cn } from "@/lib/utils";

const TINTS = [
  "bg-mark-red/15 text-crimson-ink",
  "bg-mark-orange/20 text-amber-ink",
  "bg-mark-yellow/25 text-amber-ink",
  "bg-mark-green/15 text-emerald-ink",
  "bg-mark-lime/25 text-emerald-ink",
  "bg-mark-blue/15 text-ocean-ink",
] as const;

export function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length]!;
}

/**
 * Small admin logo preview: always a white plate (artwork is drawn for white, also in dark mode),
 * with a tinted monogram when the tenant has no logo yet. Sized by the caller (`className`).
 */
export function LogoThumb({ name, logoUrl, className, padding = "p-1.5" }: { name: string; logoUrl: string | null; className?: string; padding?: string }) {
  return (
    <div className={cn("relative aspect-[16/10] w-16 shrink-0 overflow-hidden rounded-lg ring-1 ring-line", logoUrl ? "bg-white" : tintFor(name), className)}>
      {logoUrl ? (
        <Image src={logoUrl} alt={`${name} logo`} fill unoptimized sizes="160px" className={cn("object-contain", padding)} />
      ) : (
        <span className="flex size-full items-center justify-center text-sm font-extrabold tracking-tight" aria-hidden>
          {initials(name)}
        </span>
      )}
    </div>
  );
}
