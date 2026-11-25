import { cn } from "@repo/ds/lib/utils";
import type { CompanySummary } from "./api";
import { colourOf, inkOn } from "./model";

/** The initial is drawn in proportion to the tile, like a logo, not set as text. */
const SIZES = {
  xs: { className: "size-6 rounded-detail", glyph: 11 },
  sm: { className: "size-9 rounded-control", glyph: 16 },
  md: { className: "size-12 rounded-control", glyph: 21 },
  lg: { className: "size-[72px] rounded-surface", glyph: 32 },
} as const;

/** A company in its own colour with its initial: how Platform tells companies apart at a glance. */
export function CompanyTile({
  company,
  size = "sm",
  className,
}: {
  company: Pick<CompanySummary, "name" | "brandColor">;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const colour = colourOf(company);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 select-none place-items-center font-bold tracking-tight",
        SIZES[size].className,
        className
      )}
      style={{
        background: colour,
        color: inkOn(colour),
        fontSize: SIZES[size].glyph,
        lineHeight: 1,
      }}
    >
      {(company.name.trim()[0] ?? "?").toLocaleUpperCase()}
    </span>
  );
}
