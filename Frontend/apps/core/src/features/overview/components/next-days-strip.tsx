"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { addDays, dayNumber } from "../model/front-page";

export type StripEvent = {
  key: string;
  date: string;
  title: string;
  face: ReactNode;
  href?: string;
};

const DAYS = 30;
const CHIP = 300;
/** Lanes in the order they fill: just above the line, just below, then further out. */
const LANES = [
  { top: 44, stem: [80, 104] },
  { top: 156, stem: [112, 156] },
  { top: 0, stem: [36, 104] },
  { top: 200, stem: [112, 200] },
] as const;

/**
 * The next 30 days as one line across the month (D-141): a mark per week, each day's changes on it, alternating
 * above and below so they don't collide; a day that can't fit folds into its neighbour as "+N".
 */
export function NextDaysStrip({
  today,
  events,
}: {
  today: string;
  events: StripEvent[];
}) {
  const t = useTranslations("overview.front");
  const format = useFormat();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || 1000);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const fraction = (day: string) =>
    Math.min(1, Math.max(0, (dayNumber(day) - dayNumber(today)) / DAYS));
  const px = (day: string) => 16 + fraction(day) * (width - 32);

  const days = [
    ...events.reduce(
      (map, event) =>
        map.set(event.date, [...(map.get(event.date) ?? []), event]),
      new Map<string, StripEvent[]>()
    ),
  ].sort(([a], [b]) => a.localeCompare(b));
  const placed: { lane: number; date: string; items: StripEvent[] }[] = [];
  const ends = LANES.map(() => -Infinity);
  for (const [date, items] of days) {
    const start = Math.min(px(date) - 18, width - CHIP);
    const lane = ends.findIndex((end) => end + 10 <= start);
    if (lane === -1) {
      placed.at(-1)!.items.push(...items);
      continue;
    }
    ends[lane] = start + CHIP;
    placed.push({ lane, date, items: [...items] });
  }
  const lanes = Math.max(2, ...placed.map((p) => p.lane + 1));
  const shift = lanes > 2 ? 0 : -44;
  // As tall as the chips it uses and the week labels, no taller (B-495).
  const height = Math.max(136 + shift, ...placed.map((p) => LANES[p.lane]!.top + shift + 36)) + 8;
  const weeks = [0, 7, 14, 21, 28].map((d) => addDays(today, d));

  return (
    <div
      ref={box}
      className="relative"
      style={{ height }}
    >
      <span
        aria-hidden
        className="absolute inset-x-0 h-0.5 rounded-full bg-border"
        style={{ top: 107 + shift }}
      />
      {weeks.map((day, i) => (
        <span key={day} aria-hidden className={i % 2 ? "max-sm:hidden" : undefined}>
          <span
            className="absolute h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-input"
            style={{ left: px(day), top: 101 + shift }}
          />
          <span
            className="absolute -translate-x-1/2 type-meta whitespace-nowrap text-muted-foreground tabular-nums"
            style={{ left: px(day), top: 118 + shift }}
          >
            {i === 0 ? t("today") : format.date(day)}
          </span>
        </span>
      ))}
      <ul className="contents">
        {placed.map(({ lane, date, items }) => {
          const spec = LANES[lane]!;
          const left = px(date);
          const chipLeft = Math.max(0, Math.min(left - 18, width - CHIP));
          const first = items[0]!;
          const label = items.map((item) => item.title).join(" · ");
          const body = (
            <>
              <span className="flex shrink-0 -space-x-1.5 rtl:space-x-reverse">
                {items.slice(0, 3).map((item) => (
                  <span
                    key={item.key}
                    className="rounded-full ring-2 ring-inlay"
                  >
                    {item.face}
                  </span>
                ))}
              </span>
              <span className="min-w-0 truncate type-meta font-medium text-foreground">
                {first.title}
              </span>
              {items.length > 1 ? (
                <span className="shrink-0 type-meta-strong text-foreground">
                  {t("more", { count: items.length - 1 })}
                </span>
              ) : null}
              <span className="shrink-0 type-meta text-muted-foreground tabular-nums">
                {format.date(date)}
              </span>
            </>
          );
          const chip =
            "absolute flex h-9 max-w-[300px] items-center gap-2 rounded-full bg-inlay ps-1.5 pe-3 outline-none";
          return (
            <li key={date} className="contents">
              <span
                aria-hidden
                className="absolute w-px -translate-x-1/2 bg-input"
                style={{
                  left,
                  top: spec.stem[0] + shift,
                  height: spec.stem[1] - spec.stem[0],
                }}
              />
              <span
                aria-hidden
                className="absolute size-3 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_0_3px_var(--section)]"
                style={{ left, top: 102 + shift }}
              />
              {items.length === 1 && first.href ? (
                <Link
                  href={first.href}
                  title={label}
                  className={`${chip} transition-colors hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring`}
                  style={{ left: chipLeft, top: spec.top + shift }}
                >
                  {body}
                </Link>
              ) : (
                <span
                  title={label}
                  className={chip}
                  style={{ left: chipLeft, top: spec.top + shift }}
                >
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
