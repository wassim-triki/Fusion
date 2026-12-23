"use client";

import type { ReactNode } from "react";
import { cn } from "@repo/ds";
import { levelTone } from "./level-tone";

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
