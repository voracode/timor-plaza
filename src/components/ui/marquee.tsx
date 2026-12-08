import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Endlessly scrolling strip (CSS only, pauses on hover/focus, static for reduced motion).
 * The content is rendered twice; the copy is hidden from assistive tech and made inert.
 */
export function Marquee({ children, duration = 40, className }: { children: ReactNode; duration?: number; className?: string }) {
  return (
    <div className={cn("marquee overflow-hidden", className)}>
      <div className="marquee-track" style={{ "--marquee-duration": `${duration}s` } as CSSProperties}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden inert>
          {children}
        </div>
      </div>
    </div>
  );
}
