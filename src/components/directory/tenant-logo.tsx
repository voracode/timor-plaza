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

function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** Stable tint per tenant so a missing logo still looks intentional. */
function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length]!;
}

/**
 * Normalised logo tile. Logos come in every shape and background, so each one
 * sits padded on a white plate (always white, even in dark mode, because
 * artwork is designed for white). Without a logo, a tinted monogram is shown.
 */
export function TenantLogo({
  name,
  logoUrl,
  ratio = "16/10",
  className,
  priority = false,
}: {
  name: string;
  logoUrl: string | null;
  ratio?: "16/10" | "1/1";
  className?: string;
  priority?: boolean;
}) {
  const aspect = ratio === "1/1" ? "aspect-square" : "aspect-[16/10]";

  return (
    <div className={cn("relative overflow-hidden rounded-xl ring-1 ring-line", aspect, logoUrl ? "bg-white" : tintFor(name), className)}>
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={name}
          fill
          sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
          // Logos are tiny, immutable files (SVG included), so the optimiser adds nothing.
          unoptimized
          priority={priority}
          className="object-contain p-6"
        />
      ) : (
        <div className="flex size-full items-center justify-center" aria-hidden>
          <span className="text-3xl font-extrabold tracking-tight">{initials(name)}</span>
          <span className="sr-only">{name}</span>
        </div>
      )}
    </div>
  );
}
