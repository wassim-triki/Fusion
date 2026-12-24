"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, cn } from "@repo/ds";
import { useFormat } from "@repo/ds/lib/use-format";
import { Play, Square } from "@repo/ds/icons";
import { fromFraction, timeTicks, toFraction, type TimeSpan } from "../model/time";

const STEPS = 1000;
const pct = (fraction: number) => `${fraction * 100}%`;

/** The zoom control's corner, with a gap. */
const ZOOM_ROOM = 168;

/**
 * Organization's time, floating below the chart (D-130): Replay, the company's first year, the track with
 * today and each planned change on it, the last year, and the date shown. Back to today when another date shows.
 */
export function TimePill({
  span, date, planned, replaying, onDate, onReplay, onScrub, panelWidth,
}: {
  span: TimeSpan;
  date: string;
  planned: { day: string; title: string }[];
  replaying: boolean;
  onDate: (date: string) => void;
  onReplay: () => void;
  onScrub?: (active: boolean) => void;
  panelWidth: number;
}) {
  const t = useTranslations("organization.time");
  const format = useFormat();
  const at = toFraction(span, date);
  const now = toFraction(span, span.today);
  const [dragging, setDragging] = useState(false);
  const scrub = (active: boolean) => {
    setDragging(active);
    onScrub?.(active);
  };
  const shown = format.date(date, { weekday: true, year: date.slice(0, 4) === span.today.slice(0, 4) ? "auto" : "always" });
  return (
    // Centred between the zoom control and an open panel; the track gives way when room is short.
    <div
      className="pointer-events-none absolute bottom-3.5 z-10 flex max-sm:inset-x-3.5! max-sm:bottom-16 justify-center transition-[inset-inline-end] duration-(--duration-reveal) ease-emphasized"
      style={{ insetInlineStart: ZOOM_ROOM, insetInlineEnd: Math.max(ZOOM_ROOM, panelWidth + 26) }}
    >
      <div
        data-oc-overlay
        className="pointer-events-auto flex h-11 min-w-0 items-center gap-3 rounded-full border bg-popover select-none ps-2 pe-4 shadow-overlay"
      >
        <button
          type="button"
          onClick={onReplay}
          aria-label={replaying ? t("stop") : t("replay")}
          title={replaying ? t("stop") : t("replay")}
          // eslint-disable-next-line no-restricted-syntax -- the replay button toggles one thing on and off
          aria-pressed={replaying}
          className="grid size-[30px] shrink-0 place-items-center rounded-full border bg-card text-foreground hover:bg-inlay [&_svg]:size-3.5"
        >
          {replaying ? <Square /> : <Play />}
        </button>
        <span className="type-meta tabular-nums text-muted-foreground max-sm:hidden">{span.lo.slice(0, 4)}</span>
        <div className="relative h-5 w-[190px] min-w-20">
          <span aria-hidden className="absolute inset-x-0 top-2 h-1 rounded-full bg-inlay" />
          <span aria-hidden className={cn("absolute inset-s-0 top-2 h-1 rounded-full bg-primary/60", !dragging && "transition-[width] duration-300")} style={{ width: pct(Math.min(at, now)) }} />
          {planned.map((item) => (
            <i
              key={`${item.day}-${item.title}`}
              title={`${format.date(item.day)} · ${item.title}`}
              className="absolute top-[5px] size-2.5 -translate-x-1/2 rounded-full border-2 border-info bg-card rtl:translate-x-1/2"
              style={{ insetInlineStart: pct(toFraction(span, item.day)) }}
            />
          ))}
          <span aria-hidden className="absolute top-0.5 h-4 w-0.5 -translate-x-1/2 rounded-full bg-foreground/60 rtl:translate-x-1/2" style={{ insetInlineStart: pct(now) }} />
          <input
            type="range"
            min={0}
            max={STEPS}
            value={Math.round(at * STEPS)}
            aria-label={t("asOf")}
            aria-valuetext={shown}
            onChange={(event) => onDate(fromFraction(span, Number(event.target.value) / STEPS))}
            onPointerDown={() => scrub(true)}
            onPointerUp={() => scrub(false)}
            onPointerCancel={() => scrub(false)}
            onLostPointerCapture={() => scrub(false)}
            className="peer absolute inset-x-0 -top-1 h-7 w-full cursor-pointer opacity-0"
          />
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-0.5 size-4 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_0_3px_var(--popover)] rtl:translate-x-1/2",
              "peer-focus-visible:shadow-[0_0_0_3px_var(--primary-ring)]",
              // Replay glides the mark from step to step, as long as each step lasts; the hand moves it at once.
              replaying ? "transition-[inset-inline-start] duration-[450ms] ease-linear" : !dragging && "transition-[inset-inline-start] duration-150"
            )}
            style={{ insetInlineStart: pct(at) }}
          />
        </div>
        <span className="type-meta tabular-nums text-muted-foreground max-sm:hidden">{span.hi.slice(0, 4)}</span>
        <span className="type-label font-semibold whitespace-nowrap" aria-live="polite">
          {date === span.today ? t("todayOn", { date: shown }) : shown}
        </span>
        {date !== span.today && !replaying ? (
          <button type="button" onClick={() => onDate(span.today)} className="type-meta font-medium whitespace-nowrap text-muted-foreground hover:text-foreground">
            {t("todayButton")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The Organization's one time slider: the past from the company's first day (three quarters of the track), the planned
 * months after today (dashed), each planned change marked on it. Replay walks from the first day to today.
 */
export function TimeBar({
  span, date, planned, people, replaying, onDate, onReplay, onScrub, embedded = false,
}: {
  span: TimeSpan;
  date: string;
  /** Days with a planned change, and what happens on each. */
  planned: { day: string; title: string }[];
  /** Headcount on the date, when the viewer may read it. */
  people: number | null;
  replaying: boolean;
  onDate: (date: string) => void;
  onReplay: () => void;
  /** The hand takes or lets go of the thumb: while it drags, everything follows it without easing. */
  onScrub?: (active: boolean) => void;
  /** The front page shares its chart's frame with the slider underneath it. */
  embedded?: boolean;
}) {
  const t = useTranslations("organization.time");
  const format = useFormat();
  const at = toFraction(span, date);
  const now = toFraction(span, span.today);
  const shown = format.date(date, { year: "always" });
  const when = date === span.today ? t("today") : date < span.today ? t("past") : t("planned");
  const [dragging, setDragging] = useState(false);
  const scrub = (active: boolean) => {
    setDragging(active);
    onScrub?.(active);
  };
  return (
    <div className={cn("grid grid-cols-[auto_minmax(0,1fr)_150px] items-center gap-5 select-none pt-4 pb-3 max-lg:grid-cols-1", embedded ? "border-t border-border" : "rounded-surface bg-card px-5")}>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReplay}
          // eslint-disable-next-line no-restricted-syntax -- the replay button toggles one thing on and off
          aria-pressed={replaying}
        >
          {replaying ? <Square /> : <Play />}
          {replaying ? t("stop") : t("replay")}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={date === span.today && !replaying} onClick={() => onDate(span.today)}>
          {t("todayButton")}
        </Button>
      </div>
      <div className="relative h-[46px]">
        <span aria-hidden className="absolute inset-x-0 top-3 h-1.5 rounded-full bg-inlay" />
        <span aria-hidden className={cn("absolute inset-s-0 top-3 h-1.5 rounded-full bg-primary", !dragging && "transition-[width] duration-300")} style={{ width: pct(Math.min(at, now)) }} />
        <span
          aria-hidden
          className="absolute inset-e-0 top-3 h-1.5 rounded-full bg-[repeating-linear-gradient(90deg,var(--input)_0_5px,transparent_5px_9px)]"
          style={{ insetInlineStart: pct(now) }}
        />
        {planned.map((item) => (
          <i
            key={`${item.day}-${item.title}`}
            title={`${format.date(item.day)} · ${item.title}`}
            className="absolute top-2.5 size-2.5 -translate-x-1/2 rounded-full border-2 border-info bg-card rtl:translate-x-1/2"
            style={{ insetInlineStart: pct(toFraction(span, item.day)) }}
          />
        ))}
        <span aria-hidden className="absolute top-1 h-[22px] w-0.5 -translate-x-1/2 rounded-full bg-foreground rtl:translate-x-1/2" style={{ insetInlineStart: pct(now) }} />
        <span aria-hidden className="absolute inset-x-0 top-7 text-[11px] text-muted-foreground">
          {timeTicks(span).map((day, i) => (
            <span key={day} className={cn("absolute -translate-x-1/2 tabular-nums rtl:translate-x-1/2", i % 3 !== 0 && "max-sm:hidden")} style={{ insetInlineStart: pct(toFraction(span, day)) }}>
              {day.endsWith("-01-01") ? day.slice(0, 4) : format.parts(day, { month: "short" })}
            </span>
          ))}
        </span>
        <input
          type="range"
          min={0}
          max={STEPS}
          value={Math.round(at * STEPS)}
          aria-label={t("asOf")}
          aria-valuetext={shown}
          onChange={(event) => onDate(fromFraction(span, Number(event.target.value) / STEPS))}
          onPointerDown={() => scrub(true)}
          onPointerUp={() => scrub(false)}
          onPointerCancel={() => scrub(false)}
          onLostPointerCapture={() => scrub(false)}
          className="peer absolute inset-x-0 top-0 h-[30px] w-full cursor-pointer opacity-0"
        />
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-[5px] size-5 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_0_4px_var(--primary-tint)] rtl:translate-x-1/2",
            "peer-focus-visible:shadow-[0_0_0_4px_var(--primary-ring)]",
            // Replay glides the mark from step to step, as long as each step lasts; the hand moves it at once.
            replaying ? "transition-[inset-inline-start] duration-[450ms] ease-linear" : !dragging && "transition-[inset-inline-start] duration-150"
          )}
          style={{ insetInlineStart: pct(at) }}
        />
      </div>
      <div className="text-end max-lg:text-start" aria-live="polite">
        <p className="type-meta text-muted-foreground">{when}</p>
        <p className="type-label font-semibold">{shown}</p>
        {people !== null ? <p className="type-meta text-muted-foreground">{t("people", { count: people })}</p> : null}
      </div>
    </div>
  );
}
