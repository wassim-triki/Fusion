"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { CalibrationDto } from "@repo/api";
import { cn } from "@repo/ds";
import { FlowSection } from "../year/step-flow";
import { levelTone } from "./level-tone";

/**
 * The spread (D-186): one bar of the round's reviews in, a segment per level sized by its count, then the level names
 * and the three bands from Settings under it. Names sit in a row of equal columns, so a narrow segment never crowds them.
 */
export function CalibrationSpread({ calibration }: { calibration: CalibrationDto }) {
  const t = useTranslations("calibration.Spread");
  const scale = [...calibration.scale].sort((a, b) => a.value - b.value);
  const counts = new Map(calibration.spread.map((s) => [s.value, s.count]));
  const levels = scale.map((l) => ({ value: l.value, label: l.label, count: counts.get(l.value) ?? 0 }));
  const total = levels.reduce((sum, l) => sum + l.count, 0);
  const low = scale.filter((l) => l.value <= calibration.bandLowTop).length;
  const high = scale.filter((l) => l.value > calibration.bandMidTop).length;
  const bands = [
    { key: "low", span: low },
    { key: "middle", span: scale.length - low - high },
    { key: "high", span: high },
  ] as const;

  return (
    <FlowSection title={t("title")} right={t("reviewsIn", { count: total })}>
      <SpreadBar levels={levels}>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${scale.length}, minmax(0, 1fr))` }}>
          {bands.filter((band) => band.span > 0).map((band) => (
            <span key={band.key} className="rounded-nested bg-inlay py-1 text-center type-control-strong text-foreground" style={{ gridColumn: `span ${band.span}` }}>
              {t(`bands.${band.key}`)}
            </span>
          ))}
        </div>
      </SpreadBar>
    </FlowSection>
  );
}

/** One bar of a spread, lowest level first: a segment per level sized by its count, the level names under it in equal columns. */
export function SpreadBar({ levels, children }: { levels: { value: number; label: string; count: number }[]; children?: ReactNode }) {
  const columns = { gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))` };
  return (
    <>
      <div className="flex h-11 gap-[3px]">
        {levels.map((l, i) => (
          <div key={l.value} title={`${l.label}: ${l.count}`} aria-label={`${l.label}: ${l.count}`}
            className={cn("flex min-w-8 items-center justify-center rounded-inset type-control-strong tabular-nums text-foreground", levelTone(i, levels.length).fill,
              l.count === 0 && "opacity-50")}
            style={{ flex: `${l.count} 1 0%` }}>
            {l.count}
          </div>
        ))}
      </div>
      <div className="grid gap-2" style={columns}>
        {levels.map((l, i) => (
          <span key={l.value} className="flex items-start gap-2 type-control text-foreground">
            <i aria-hidden className={cn("mt-[5px] block size-2.5 shrink-0 rounded-full", levelTone(i, levels.length).dot)} />
            {l.label}
          </span>
        ))}
      </div>
      {children}
    </>
  );
}
