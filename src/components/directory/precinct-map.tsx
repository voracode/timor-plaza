import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Schematic precinct explorer. It is a diagram, not a survey: blocks show which
 * buildings exist and let visitors filter the directory by building with one
 * click (every block is a real link, so it works without JavaScript and is
 * reachable by keyboard). Positions are illustrative and labelled as such.
 */
interface Block {
  code: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string; // CSS variable of a logo colour
  dashed?: boolean;
}

const BLOCKS: Block[] = [
  { code: "TIMOR_PLAZA_HOTEL", x: 20, y: 20, w: 160, h: 110, color: "var(--color-mark-orange)" },
  { code: "TIMOR_PLAZA_MALL", x: 20, y: 146, w: 300, h: 194, color: "var(--color-mark-red)" },
  { code: "CBD_1", x: 344, y: 20, w: 94, h: 94, color: "var(--color-mark-yellow)" },
  { code: "CBD_2", x: 454, y: 20, w: 94, h: 94, color: "var(--color-mark-green)" },
  { code: "CBD_3", x: 344, y: 130, w: 94, h: 94, color: "var(--color-mark-lime)" },
  { code: "CBD_4", x: 454, y: 130, w: 94, h: 94, color: "var(--color-mark-blue)" },
  { code: "CBD_10", x: 344, y: 240, w: 204, h: 100, color: "var(--color-ocean)" },
  { code: "HERA_PROJECT", x: 572, y: 20, w: 48, h: 320, color: "var(--color-muted)", dashed: true },
];

export interface MapBuilding {
  code: string;
  shortName: string;
  name: string;
  /** Tenants shown for the current filters. */
  count: number;
}

export function PrecinctMap({
  buildings,
  selected,
  hrefFor,
  label,
  countLabel,
  className,
}: {
  buildings: MapBuilding[];
  selected: string;
  /** Link target for a building; `""` clears the building filter. */
  hrefFor: (code: string) => string;
  label: string;
  countLabel: (count: number) => string;
  className?: string;
}) {
  const byCode = new Map(buildings.map((b) => [b.code, b]));

  return (
    <svg viewBox="0 0 640 360" role="group" aria-label={label} className={cn("h-auto w-full", className)}>
      <rect x="0" y="0" width="640" height="360" rx="20" className="fill-line/40" />
      {BLOCKS.map((block) => {
        const b = byCode.get(block.code);
        if (!b) return null;
        const isSelected = selected === block.code;
        const dimmed = b.count === 0 && !isSelected;
        const cx = block.x + block.w / 2;
        const cy = block.y + block.h / 2;
        const vertical = block.w < 60;

        return (
          <Link key={block.code} href={hrefFor(isSelected ? "" : block.code)} aria-label={`${b.name}, ${countLabel(b.count)}`} aria-current={isSelected ? "true" : undefined} scroll={false} className="group/block outline-offset-2">
            <title>{`${b.name} — ${countLabel(b.count)}`}</title>
            <rect
              x={block.x}
              y={block.y}
              width={block.w}
              height={block.h}
              rx="12"
              fill={block.color}
              fillOpacity={isSelected ? 0.4 : dimmed ? 0.07 : 0.2}
              stroke={block.color}
              strokeWidth={isSelected ? 3 : 1.5}
              strokeDasharray={block.dashed ? "6 5" : undefined}
              className="transition-[fill-opacity] duration-200 group-hover/block:[fill-opacity:0.38]"
            />
            <g transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined} className="fill-foreground" textAnchor="middle" dominantBaseline="middle">
              <text x={cx} y={vertical ? cy : cy - 8} fontSize="17" fontWeight="700" opacity={dimmed ? 0.5 : 1}>
                {b.shortName}
              </text>
              {!vertical ? (
                <text x={cx} y={cy + 14} fontSize="12" fontWeight="500" opacity={dimmed ? 0.45 : 0.75}>
                  {b.count}
                </text>
              ) : null}
            </g>
          </Link>
        );
      })}
    </svg>
  );
}
