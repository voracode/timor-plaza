import { cn } from "@/lib/utils";

/**
 * The Timor Plaza grid mark: six squares in the brand colours.
 * Decorative by default (`title` omitted → aria-hidden).
 */
export function LogoMark({
  className,
  title,
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 316 316"
      className={cn("size-10", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <rect x="0" y="0" width="100" height="100" fill="#E5322E" />
      <rect x="108" y="0" width="100" height="100" fill="#F1812D" />
      <rect x="216" y="0" width="100" height="100" fill="#FFD022" />
      <rect x="108" y="108" width="100" height="100" fill="#039743" />
      <rect x="216" y="108" width="100" height="100" fill="#95C13A" />
      <rect x="108" y="216" width="100" height="100" fill="#009FD6" />
    </svg>
  );
}
