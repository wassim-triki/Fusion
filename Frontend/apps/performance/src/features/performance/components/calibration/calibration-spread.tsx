"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { CalibrationDto } from "@repo/api";
import { cn } from "@repo/ds";
import { levelTone } from "./level-tone";

/**
 * The round's spread, small, for the band at the top of the page (D-186): a column per level, its count under it.
 * A level being previewed shows what the change would do (one off the level it leaves, one on the level it reaches)
 * before it's confirmed; a gap sits between the three bands from Settings.
 */
export function MiniSpread({ calibration, move }: { calibration: CalibrationDto; move?: { from: number; to: number } | null }) {
  const t = useTranslations("calibration.Spread");
  const scale = [...calibration.scale].sort((a, b) => a.value - b.value);
  const counts = new Map(calibration.spread.map((s) => [s.value, s.count]));
  const levels = scale.map((l) => {
    const delta = move ? (l.value === move.to ? 1 : l.value === move.from ? -1 : 0) : 0;
    return { value: l.value, label: l.label, count: (counts.get(l.value) ?? 0) + delta, delta };
  });
  const most = Math.max(1, ...levels.map((l) => l.count));
  const bandOf = (value: number) => (value <= calibration.bandLowTop ? 0 : value <= calibration.bandMidTop ? 1 : 2);
  return (
    <div role="list" aria-label={t("title")} className="flex items-end gap-1.5">
      {levels.map((l, i) => (
        <div key={l.value} role="listitem" aria-label={`${l.label}: ${l.count}`} title={l.label}
          className={cn("grid w-[68px] justify-items-center gap-1.5", i > 0 && bandOf(l.value) !== bandOf(levels[i - 1]!.value) && "ms-2.5")}>
          <span aria-hidden className={cn("h-4 type-meta-strong tabular-nums text-primary-ink", !l.delta && "invisible")}>{l.delta > 0 ? "+1" : "−1"}</span>
          <div className="flex h-12 w-10 items-end">
            <i aria-hidden className={cn("block w-full rounded-nested transition-[height,background-color] duration-500", l.delta ? "bg-primary" : levelTone(i, levels.length).fill)}
              style={{ height: `${Math.max(6, (l.count / most) * 100)}%` }} />
          </div>
          <span className="type-label tabular-nums text-foreground">{l.count}</span>
          <span className="h-8 text-center type-meta leading-tight text-foreground">{l.label}</span>
        </div>
      ))}
    </div>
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
