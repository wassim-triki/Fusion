import { cn } from "@repo/ds/lib/utils";
import type { CompanySummary } from "./api";
import { colourOf, inkOn } from "./model";

/** The initial is drawn in proportion to the tile, like a logo, not set as text. */
const SIZES = {
  xs: { className: "size-6 rounded-detail", glyph: 11, pad: "p-0.5" },
  sm: { className: "size-9 rounded-control", glyph: 16, pad: "p-1" },
  md: { className: "size-12 rounded-control", glyph: 21, pad: "p-1.5" },
  lg: { className: "size-[72px] rounded-surface", glyph: 32, pad: "p-2.5" },
} as const;

/** Where Identity serves a company's logo at a given version (cached for good). */
export function logoUrl(tenantId: string, version: string): string {
  return `/api/identity/brand/logos/${tenantId}/${version}.png`;
}

/** A company as Platform tells it apart at a glance: its own logo, or its initial in its own colour. */
export function CompanyTile({
  company,
  size = "sm",
  className,
}: {
  company: Pick<CompanySummary, "name" | "brandColor"> &
    Partial<Pick<CompanySummary, "tenantId" | "logoVersion">>;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (company.tenantId && company.logoVersion)
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 select-none place-items-center border border-border bg-white",
          SIZES[size].className,
          SIZES[size].pad,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Identity's versioned PNG, cached for good */}
        <img
          src={logoUrl(company.tenantId, company.logoVersion)}
          alt=""
          className="size-full object-contain"
        />
      </span>
    );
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
