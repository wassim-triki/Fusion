"use client";

import { useTranslations } from "next-intl";
import { Check, Palette } from "../icons";
import { cn } from "../lib/utils";
import { FUSION_COLORS, isBrandColor, readableText } from "./palette";

/** Fusion's own colour, what a company shows until it picks one. */
export const FUSION_AMBER = "#f4c414";

function Swatch({
  color,
  label,
  selected,
  disabled,
  onSelect,
}: {
  color: string;
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // eslint-disable-next-line no-restricted-syntax -- Brand swatches carry their own colour meaning (DESIGN.md choices exception).
      aria-pressed={selected}
      title={label}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "grid size-9 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
        selected && "ring-2 ring-foreground"
      )}
      style={{ background: color, color: readableText(color).text }}
    >
      {selected ? <Check aria-hidden className="size-4" /> : null}
    </button>
  );
}

/**
 * A company's colour (Brand, Open a company): the logo's own colours first, then Fusion's, then any colour.
 * `null` is Fusion amber, the colour a company has until it picks one.
 */
export function BrandColorPicker({
  value,
  logoColors,
  onPick,
  disabled = false,
}: {
  value: string | null;
  logoColors: string[];
  onPick: (color: string | null) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("ds.brandColor");
  const anyColor =
    value && !FUSION_COLORS.includes(value as never) && !logoColors.includes(value) ? value : null;
  // One row: the logo's colours, a hairline, then Fusion's; the groups are told apart by the line, not by titles.
  return (
    <div className="flex flex-wrap items-center gap-2">
      {logoColors.map((color) => (
        <Swatch key={color} color={color} label={t("fromLogoColor", { color })} selected={value === color} disabled={disabled} onSelect={() => onPick(color)} />
      ))}
      {logoColors.length > 0 ? <span aria-hidden className="mx-1 h-6 w-px bg-border" /> : null}
      <Swatch color={FUSION_AMBER} label={t("fusionAmber")} selected={value === null} disabled={disabled} onSelect={() => onPick(null)} />
      {FUSION_COLORS.map((color) => (
        <Swatch key={color} color={color} label={color} selected={value === color} disabled={disabled} onSelect={() => onPick(color)} />
      ))}
      <label
        title={t("anyColor")}
        className={cn(
          "relative grid size-9 cursor-pointer place-items-center rounded-full bg-[conic-gradient(from_0deg,#e5484d,#f5b800,#46a758,#0ea5a5,#3e63dd,#8e4ec6,#e5484d)] ring-offset-2 ring-offset-background focus-within:ring-2 focus-within:ring-ring",
          anyColor && "ring-2 ring-foreground"
        )}
      >
        <Palette aria-hidden className="size-4 text-white" />
        <input
          type="color"
          aria-label={t("anyColor")}
          disabled={disabled}
          value={value ?? "#7c4dcc"}
          onChange={(event) => isBrandColor(event.target.value) && onPick(event.target.value.toLowerCase())}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
