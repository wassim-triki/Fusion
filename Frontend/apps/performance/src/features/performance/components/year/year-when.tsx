"use client";

import { YEAR_SETUP_SPOTS } from "./year-setup-tour";

import {
  Fragment,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import type { YearPlanDto } from "@repo/api";
import { cn } from "@repo/ds";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@repo/ds/components/ui/popover";
import { personHue } from "@repo/ds/components/ui/person-avatar";
import { dateFormatter, formatDate } from "@repo/ds/lib/dates";
import { ChevronLeft, ChevronRight, RotateCcw, X } from "@repo/ds/icons";
import { day, daysBetween } from "./year-words";

/** The year's dated moments in order: its first day, Planning's end, the moments within, results out, its last day. */
export type MomentKey =
  | "startDate"
  | "planningEndsOn"
  | "midYearCheckInOn"
  | "reviewOpensOn"
  | "selfReviewsDueOn"
  | "managerReviewsDueOn"
  | "calibrationOn"
  | "resultsOutOn"
  | "endDate";

export interface Holiday {
  date: string;
  name: string;
}
export interface DaysOff {
  holidays: Holiday[];
  /** Not one of the company's working weekdays. */
  isRestDay: (iso: string) => boolean;
  isOff: (iso: string) => boolean;
  nextWorkingDay: (iso: string) => string;
}

type PhaseKey = "goals" | "checkIn" | "reviews";
interface Phase {
  key: PhaseKey;
  hue: string;
  moments: MomentKey[];
  targets?: MomentKey[];
}
type Grip =
  | { kind: "phase"; phase: Phase }
  | { kind: "moment"; key: MomentKey };

/** One hue per chapter (blue goals, green check-in, violet reviews); amber is kept for a day off. */
const PHASES: Phase[] = [
  {
    key: "goals",
    hue: "var(--identity-1)",
    moments: ["startDate", "planningEndsOn"],
  },
  { key: "checkIn", hue: "var(--identity-2)", moments: ["midYearCheckInOn"] },
  {
    key: "reviews",
    hue: "var(--identity-4)",
    moments: [
      "reviewOpensOn",
      "selfReviewsDueOn",
      "managerReviewsDueOn",
      "calibrationOn",
      "resultsOutOn",
    ],
    targets: ["calibrationOn", "resultsOutOn"],
  },
];
/** The check-in is drawn as the two weeks it reaches managers (B-680). */
const CHECK_IN_DAYS = 14;
/** How much wider a day inside a chapter is drawn than a quiet day between chapters. */
const ZOOM = 2.6;

/**
 * The timeline's scale: the year end to end, the chapters drawn wider than the quiet weeks between them, so the
 * three ranges read at a glance without changing the layout. `pct` places a date; `dayAt` reads one back from a place.
 */
function timeScale(year: YearPlanDto) {
  const total = daysBetween(year.startDate, year.endDate) + 1;
  const ranges: [number, number][] = [
    [0, daysBetween(year.startDate, year.planningEndsOn)],
    ...(year.midYearCheckInOn ? [[daysBetween(year.startDate, year.midYearCheckInOn), daysBetween(year.startDate, year.midYearCheckInOn) + CHECK_IN_DAYS] as [number, number]] : []),
    [daysBetween(year.startDate, year.reviewOpensOn), daysBetween(year.startDate, year.resultsOutOn)],
  ];
  const weight = (d: number) => (ranges.some(([a, b]) => d >= a && d < b) ? ZOOM : 1);
  const cumulative = [0];
  for (let d = 0; d < total; d++) cumulative.push(cumulative[d]! + weight(d));
  const sum = cumulative[total]!;
  const at = (days: number) => {
    const d = Math.max(0, Math.min(total, days));
    const whole = Math.floor(d);
    return cumulative[whole]! + (d - whole) * (whole < total ? weight(whole) : 0);
  };
  return {
    total,
    pct: (iso: string) => (at(daysBetween(year.startDate, iso)) / sum) * 100,
    dayAt: (percent: number) => {
      const target = (Math.max(0, Math.min(100, percent)) / 100) * sum;
      let d = 0;
      while (d < total && cumulative[d + 1]! <= target) d++;
      return d + (d < total ? (target - cumulative[d]!) / weight(d) : 0);
    },
  };
}

const WORD = {
  startDate: "yearStarts",
  planningEndsOn: "goalsAgreed",
  midYearCheckInOn: "midYearCheckInOn",
  reviewOpensOn: "reviewsOpen",
  selfReviewsDueOn: "selfReviewsDueOn",
  managerReviewsDueOn: "managerReviewsDueOn",
  calibrationOn: "calibrationOn",
  resultsOutOn: "resultsOut",
  endDate: "yearEnds",
} as const satisfies Record<MomentKey, string>;

export function addDays(iso: string, count: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

const hasCheckIn = (year: YearPlanDto) => year.midYearCheckInOn !== null;
const phasesOf = (year: YearPlanDto) =>
  PHASES.filter((p) => p.key !== "checkIn" || hasCheckIn(year));
/** The moments in order, the year's last day closing them. */
const orderOf = (year: YearPlanDto): MomentKey[] => [
  ...phasesOf(year).flatMap((p) => p.moments),
  "endDate",
];
const at = (year: YearPlanDto, key: MomentKey) => year[key] ?? year.startDate;

/** A moment sits strictly between its neighbours. */
function bounds(year: YearPlanDto, key: MomentKey): [string | null, string] {
  const order = orderOf(year),
    i = order.indexOf(key);
  return [
    i > 0 ? addDays(at(year, order[i - 1]!), 1) : null,
    addDays(at(year, order[i + 1]!), -1),
  ];
}

/** The year's start moves every date with it; any other date is kept between its neighbours. */
export function setMoment(
  year: YearPlanDto,
  key: MomentKey,
  iso: string
): YearPlanDto {
  if (key === "startDate") {
    const by = daysBetween(year.startDate, iso);
    const next = { ...year };
    for (const k of Object.keys(WORD) as MomentKey[])
      if (next[k]) next[k] = addDays(next[k]!, by);
    return next;
  }
  const [lo, hi] = bounds(year, key);
  return { ...year, [key]: lo && iso < lo ? lo : iso > hi ? hi : iso };
}

/** Why a day is off: its holiday's name, or the weekday the company rests on. */
function offReason(
  iso: string,
  days: DaysOff,
  locale: string,
  aWeekday: (weekday: string) => string
): string | null {
  const holiday = days.holidays.find((h) => h.date === iso);
  if (holiday) return holiday.name;
  return days.isRestDay(iso)
    ? aWeekday(
        dateFormatter({ weekday: "long" }, locale).format(
          new Date(`${iso}T12:00:00Z`)
        )
      )
    : null;
}

const offMoments = (year: YearPlanDto, days: DaysOff) =>
  orderOf(year).filter(
    (k) => k !== "startDate" && k !== "endDate" && days.isOff(at(year, k))
  );

/**
 * When the year runs (B-676): the year as three chapters, every change made on the picture of time itself. The year's
 * start in the title moves everything; one lane per chapter over its card (B-706): Goals stretches at its end, the
 * check-in slides whole, Reviews stretches at both ends and its steps move inside; card and lane light each other. Each
 * date also opens its month beside its chapter: weekends dim, holidays dotted, the other dates ringed, days that would cross a neighbour refused. The
 * check-in can be dropped and brought back; one click moves every date off a day off; Fusion's dates come back.
 */
export function YearWhen({
  year,
  proposed,
  days,
  pair,
  onYear,
}: {
  year: YearPlanDto;
  /** What Fusion proposed: the reset brings it back. */
  proposed: YearPlanDto;
  days: DaysOff;
  /** Two people from the year, drawn on the check-in's picture. */
  pair: [string, string] | null;
  onYear: (year: YearPlanDto) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const locale = useLocale();
  const [open, setOpen] = useState<MomentKey | null>(null);
  const [hot, setHot] = useState<PhaseKey | null>(null);
  const [flash, setFlash] = useState<{ keys: MomentKey[]; n: number }>({
    keys: [],
    n: 0,
  });
  const [hotKey, setHotKey] = useState<MomentKey | null>(null);
  const drag = useRef<{
    grip: Grip;
    x: number;
    base: YearPlanDto;
    days: number;
    width: number;
    left: number;
    from: number;
  } | null>(null);
  const [dragging, setDragging] = useState<Grip | null>(null);

  // While a grip is held the scale stays the one it was grabbed on, so the chapters don't stretch under the pointer.
  const [frozen, setFrozen] = useState<YearPlanDto | null>(null);
  const scale = useMemo(() => timeScale(frozen ?? year), [frozen, year]);
  const total = scale.total;
  const pct = scale.pct;
  const name = (key: MomentKey) => t(`moment.${WORD[key]}`);
  const whyOff = (iso: string) =>
    days.isOff(iso)
      ? offReason(iso, days, locale, (weekday) => t("aWeekday", { weekday }))
      : null;
  const lit = (keys: MomentKey[]) => setFlash((f) => ({ keys, n: f.n + 1 }));
  const offs = offMoments(year, days);
  const changed =
    hasCheckIn(year) !== hasCheckIn(proposed) ||
    (Object.keys(WORD) as MomentKey[]).some((k) => year[k] !== proposed[k]);
  const spanWords = (from: string, to: string) => {
    const n = daysBetween(from, to);
    return n < 14
      ? t("span.days", { count: n })
      : n < 70
        ? t("span.weeks", { count: Math.round(n / 7) })
        : t("span.months", { count: Math.round(n / 30.4) });
  };

  const pick = (key: MomentKey, iso: string) => {
    onYear(setMoment(year, key, iso));
    lit(key === "startDate" ? (Object.keys(WORD) as MomentKey[]) : [key]);
    if (key === "startDate") toast.success(t("yearMovedToast"));
    setOpen(null);
  };
  const moveOffDays = () => {
    let next = year;
    for (const k of offs)
      next = setMoment(next, k, days.nextWorkingDay(at(next, k)));
    onYear(next);
    lit(offs);
    toast.success(t("offMovedToast", { count: offs.length }));
  };
  const checkIn = (on: boolean) => {
    if (!on) return onYear({ ...year, midYearCheckInOn: null });
    const mid = days.nextWorkingDay(
      addDays(
        year.planningEndsOn,
        Math.round(daysBetween(year.planningEndsOn, year.reviewOpensOn) / 2)
      )
    );
    onYear({ ...year, midYearCheckInOn: mid });
    lit(["midYearCheckInOn"]);
  };

  // A grip on the timeline: a whole chapter slides (its dates together, never past their neighbours, the year's start
  // staying), or one date moves alone within setMoment's limits. Arrow keys move it a day, a week with Shift.
  const reach = (phase: Phase): [string, string] => {
    const from = at(year, phase.moments[0]!);
    return [
      from,
      phase.key === "checkIn"
        ? addDays(from, CHECK_IN_DAYS)
        : at(year, phase.moments[phase.moments.length - 1]!),
    ];
  };
  const moveBy = (base: YearPlanDto, grip: Grip, n: number) => {
    if (grip.kind === "moment")
      return setMoment(base, grip.key, addDays(at(base, grip.key), n));
    const keys = grip.phase.moments.filter((k) => k !== "startDate");
    const order = orderOf(base);
    const first = keys[0]!,
      last = keys[keys.length - 1]!;
    const lo = order[order.indexOf(first) - 1]!,
      hi = order[order.indexOf(last) + 1]!;
    n = Math.max(n, daysBetween(at(base, first), at(base, lo)) + 1);
    n = Math.min(n, daysBetween(at(base, last), at(base, hi)) - 1);
    const next = { ...base };
    for (const k of keys) next[k] = addDays(at(base, k), n);
    return next;
  };
  const phaseOf = (grip: Grip) =>
    grip.kind === "phase"
      ? grip.phase.key
      : PHASES.find((p) => p.moments.includes(grip.key))!.key;
  const rtl = () => (document.dir === "rtl" ? -1 : 1);
  const end = () => {
    drag.current = null;
    setDragging(null);
    setFrozen(null);
  };
  const grab = (grip: Grip) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      const box = event.currentTarget.closest("[data-track]")?.getBoundingClientRect();
      const width = box?.width || 1;
      const left = box?.left ?? 0;
      const place = (x: number) => ((rtl() > 0 ? x - left : left + width - x) / width) * 100;
      drag.current = {
        grip,
        x: event.clientX,
        base: year,
        days: 0,
        width,
        left,
        from: scale.dayAt(place(event.clientX)),
      };
      setFrozen(year);
      setDragging(grip);
      setOpen(null);
      setHot(phaseOf(grip));
      setHotKey(grip.kind === "moment" ? grip.key : null);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      event.stopPropagation();
      const place = ((rtl() > 0 ? event.clientX - d.left : d.left + d.width - event.clientX) / d.width) * 100;
      const n = Math.round(scale.dayAt(place) - d.from);
      if (n === d.days) return;
      d.days = n;
      onYear(moveBy(d.base, d.grip, n));
    },
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      const dir =
        event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!dir) return;
      event.preventDefault();
      event.stopPropagation();
      onYear(moveBy(year, grip, dir * rtl() * (event.shiftKey ? 7 : 1)));
    },
  });
  const sliderOf = (label: string, iso: string) => ({
    role: "slider" as const,
    tabIndex: 0,
    "aria-label": label,
    "aria-valuetext": day(iso, locale),
    "aria-valuemin": 0,
    "aria-valuemax": total,
    "aria-valuenow": daysBetween(year.startDate, iso),
  });

  const tipFor = (phase: Phase) => {
    if (dragging?.kind === "phase" && dragging.phase.key === phase.key) {
      const [from, to] = reach(phase);
      return {
        text: `${day(from, locale)} – ${day(to, locale)} · ${spanWords(from, to)}`,
        at: (pct(from) + pct(to)) / 2,
        off: false,
      };
    }
    if (!hotKey || !phase.moments.includes(hotKey)) return null;
    const iso = at(year, hotKey);
    const why = hotKey === "startDate" ? null : whyOff(iso);
    return {
      text: [name(hotKey), day(iso, locale), why].filter(Boolean).join(" · "),
      at: pct(iso),
      off: why !== null,
    };
  };

  const lane = (phase: Phase) => {
    const shown = phase.key !== "checkIn" || hasCheckIn(year);
    const [from, to] = reach(phase);
    const tip = shown ? tipFor(phase) : null;
    const edge = (key: MomentKey, side: "start" | "end") => (
      <span
        {...sliderOf(name(key), at(year, key))}
        {...grab({ kind: "moment", key })}
        onPointerEnter={() => setHotKey(key)}
        className={cn(
          "absolute inset-y-0 z-[2] grid w-4 cursor-ew-resize touch-none place-items-center rounded-control-sm outline-none focus-visible:ring-2 focus-visible:ring-primary",
          side === "start" ? "start-0" : "end-0"
        )}
      >
        <i
          aria-hidden
          className="h-3.5 w-[3px] rounded-full bg-[color-mix(in_oklab,var(--c)_40%,var(--background))]"
        />
      </span>
    );
    return (
      <div
        key={phase.key}
        onPointerEnter={() => setHot(phase.key)}
        onPointerLeave={() => {
          if (drag.current) return;
          setHot(null);
          setHotKey(null);
        }}
        style={{ "--c": phase.hue } as CSSProperties}
        className={cn(
          "grid h-[58px] grid-cols-[150px_minmax(0,1fr)] max-sm:grid-cols-[96px_minmax(0,1fr)] items-center rounded-inset transition-colors",
          hot === phase.key &&
            "bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]"
        )}
      >
        <span
          className={cn(
            "flex items-center gap-2.5 ps-1.5 type-section-title max-sm:gap-1.5 max-sm:ps-0 max-sm:text-[15px] max-sm:whitespace-nowrap",
            !shown && "text-muted-foreground"
          )}
        >
          <i
            aria-hidden
            className={cn(
              "size-[9px] rounded-full bg-(--c)",
              !shown && "opacity-40"
            )}
          />
          {t(`chapter.${phase.key}`)}
        </span>
        <div data-track className="relative h-full touch-none">
          {months.slice(1).map((m) => (
            <span
              key={m.iso}
              aria-hidden
              className="absolute inset-y-0 w-px bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"
              style={{ insetInlineStart: `${m.left}%` }}
            />
          ))}
          {shown ? (
            <span
              {...(phase.key === "goals"
                ? {}
                : {
                    ...sliderOf(
                      t("dragPhase", { phase: t(`chapter.${phase.key}`) }),
                      from
                    ),
                    ...grab({ kind: "phase", phase }),
                  })}
              className={cn(
                "absolute top-[13px] h-8 touch-none rounded-control-sm bg-(--c) outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-primary",
                phase.key !== "goals" && "cursor-grab active:cursor-grabbing",
                hot === phase.key &&
                  "shadow-[0_0_0_3px_color-mix(in_oklab,var(--foreground)_12%,transparent)]"
              )}
              style={{
                insetInlineStart: `${pct(from)}%`,
                width: `${pct(to) - pct(from)}%`,
              }}
            >
              {phase.key === "goals" ? edge("planningEndsOn", "end") : null}
              {phase.key === "reviews" ? (
                <>
                  {edge("reviewOpensOn", "start")}
                  {edge("resultsOutOn", "end")}
                </>
              ) : null}
            </span>
          ) : null}
          {phase.key === "reviews"
            ? (
                [
                  "selfReviewsDueOn",
                  "managerReviewsDueOn",
                  "calibrationOn",
                ] as const
              ).map((key) => (
                <span
                  key={key}
                  {...sliderOf(name(key), at(year, key))}
                  {...grab({ kind: "moment", key })}
                  onPointerEnter={() => setHotKey(key)}
                  className={cn(
                    "absolute top-1/2 z-[3] size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border-[3px] border-(--c) bg-white shadow-[0_1px_3px_rgb(0_0_0/0.3)] outline-none transition-transform focus-visible:ring-2 focus-visible:ring-primary rtl:translate-x-1/2",
                    hotKey === key && "scale-135"
                  )}
                  style={{ insetInlineStart: `${pct(at(year, key))}%` }}
                />
              ))
            : null}
          {tip ? (
            <span
              className={cn(
                "pointer-events-none absolute bottom-[calc(100%-8px)] z-[9] -translate-x-1/2 whitespace-nowrap rounded-control-sm bg-popover px-2.5 py-1 type-meta-strong shadow-[0_6px_18px_rgb(0_0_0/0.35)] rtl:translate-x-1/2",
                tip.off &&
                  "bg-[color-mix(in_oklab,var(--warning)_14%,var(--popover))] text-warning"
              )}
              style={{ insetInlineStart: `${tip.at}%` }}
            >
              {tip.text}
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  const months = Array.from({ length: 13 }, (_, i) => {
    const first = new Date(`${year.startDate}T00:00:00Z`);
    first.setUTCDate(1);
    first.setUTCMonth(first.getUTCMonth() + i);
    const iso = first.toISOString().slice(0, 10);
    return { iso, left: i === 0 ? 0 : pct(iso), label: pct(addDays(iso, 15)) };
  }).filter((m) => m.label <= 97);
  const monthName = dateFormatter({ month: "short" }, locale);

  const dateChip = (key: MomentKey, phase: Phase) => {
    const iso = at(year, key);
    const off = key !== "startDate" && days.isOff(iso);
    const target = phase.targets?.includes(key);
    const moved = year[key] !== proposed[key];
    return (
      <button
        type="button"
        aria-expanded={open === key}
        onClick={() => setOpen(open === key ? null : key)}
        key={flash.keys.includes(key) ? `${key}-${flash.n}` : key}
        className={cn(
          "h-[30px] whitespace-nowrap rounded-control-sm px-[11px] type-control-strong tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
          target
            ? "shadow-[inset_0_0_0_1.5px_var(--inlay)] hover:bg-inlay"
            : "bg-inlay hover:bg-[color-mix(in_oklab,var(--foreground)_8%,var(--inlay))]",
          (open === key || hotKey === key) &&
            "bg-[color-mix(in_oklab,var(--foreground)_8%,var(--inlay))]",
          moved &&
            !off &&
            "inline-flex items-center gap-1.5 before:size-1.5 before:rounded-full before:bg-primary",
          off &&
            "bg-warning-subtle text-warning hover:bg-[color-mix(in_oklab,var(--warning)_20%,transparent)]",
          flash.keys.includes(key) && "animate-in zoom-in-90 duration-500"
        )}
      >
        {day(iso, locale)}
      </button>
    );
  };

  const picker = (key: MomentKey, phase: Phase) => (
    <MonthPicker
      key={key}
      year={year}
      moment={key}
      hue={phase.hue}
      name={name(key)}
      days={days}
      range={
        key === "startDate"
          ? [addDays(proposed.startDate, -90), addDays(proposed.startDate, 180)]
          : bounds(year, key)
      }
      onPick={(iso) => pick(key, iso)}
    />
  );

  const chapter = (phase: Phase) => {
    if (phase.key === "checkIn" && !hasCheckIn(year)) {
      return (
        <div
          data-tour={YEAR_SETUP_SPOTS.when.checkIn}
          className="grid gap-3.5 rounded-surface p-5 shadow-[inset_0_0_0_1px_var(--border)]"
          style={{ "--c": phase.hue } as CSSProperties}
        >
          <div className="grid h-[116px] place-items-center rounded-inset opacity-25 grayscale">
            <Picture phase="checkIn" pair={pair} />
          </div>
          <h2 className="type-page-title text-muted-foreground">
            {t("noCheckIn")}
          </h2>
          <button
            type="button"
            onClick={() => checkIn(true)}
            className="h-8 justify-self-start rounded-control bg-inlay px-[13px] type-control-strong hover:bg-[color-mix(in_oklab,var(--foreground)_8%,var(--inlay))]"
          >
            {t("addCheckIn")}
          </button>
        </div>
      );
    }
    const first = at(year, phase.moments[0]!),
      last = at(year, phase.moments[phase.moments.length - 1]!);
    const mine =
      open && phase.moments.includes(open) && open !== "startDate"
        ? open
        : null;
    return (
      <Popover
        open={mine !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null);
        }}
      >
        <PopoverAnchor asChild>
          <div
            data-tour={YEAR_SETUP_SPOTS.when[phase.key]}
            onPointerEnter={() => setHot(phase.key)}
            onPointerLeave={() => {
              setHot(null);
              setHotKey(null);
            }}
            style={{ "--c": phase.hue } as CSSProperties}
            className={cn(
              "group relative grid gap-3.5 rounded-surface bg-card p-surface transition-shadow",
              hot === phase.key &&
                "shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--c)_55%,transparent)]"
            )}
          >
            {phase.key === "checkIn" ? (
              <button
                type="button"
                onClick={() => checkIn(false)}
                aria-label={t("dropCheckIn")}
                title={t("dropCheckIn")}
                className="absolute end-3.5 top-3.5 grid size-[30px] place-items-center rounded-control-sm bg-inlay text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
            <div className="grid h-[116px] place-items-center rounded-inset bg-[color-mix(in_oklab,var(--c)_12%,var(--inlay))]">
              <Picture phase={phase.key} pair={pair} />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="type-page-title">{t(`chapter.${phase.key}`)}</h2>
              <span className="whitespace-nowrap type-meta tabular-nums text-muted-foreground">
                {phase.key === "checkIn"
                  ? t("span.weeks", { count: CHECK_IN_DAYS / 7 })
                  : phase.moments.length === 1
                    ? t("span.oneDay")
                    : spanWords(first, last)}
              </span>
            </div>
            <div className="grid gap-0.5">
              {phase.moments.map((key) => {
                const target = phase.targets?.includes(key);
                return (
                  <div
                    key={key}
                    onPointerEnter={() => setHotKey(key)}
                    className="flex items-center justify-between gap-2.5 py-[5px] type-control"
                  >
                    <span className="flex items-center gap-[9px]">
                      <i
                        aria-hidden
                        className={cn(
                          "size-2 rounded-full",
                          target
                            ? "shadow-[inset_0_0_0_1.5px_var(--c)]"
                            : "bg-(--c)"
                        )}
                      />
                      {name(key)}
                    </span>
                    {key === "startDate" ? (
                      // The year's start is set in the title, where it moves the whole year; here it only reads.
                      <span className="px-[11px] type-control-strong tabular-nums text-muted-foreground">
                        {day(year.startDate, locale)}
                      </span>
                    ) : (
                      dateChip(key, phase)
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </PopoverAnchor>
        {mine ? (
          <PopoverContent
            side="left"
            align="start"
            sideOffset={16}
            collisionPadding={16}
            className="w-[320px] gap-2.5 p-3.5"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            {picker(mine, phase)}
          </PopoverContent>
        ) : null}
      </Popover>
    );
  };

  const long = (iso: string) => formatDate(iso, { year: "always", locale });

  return (
    <div className="grid gap-[18px]">
      <div className="flex flex-wrap items-end gap-3.5">
        <h1 className="type-moment text-foreground">
          {t("whenTitle", { name: year.name })}
        </h1>
        <span className="flex items-center gap-1.5 pb-[3px] type-body text-muted-foreground">
          <Popover
            open={open === "startDate"}
            onOpenChange={(o) => setOpen(o ? "startDate" : null)}
          >
            <PopoverAnchor asChild>
              <button
                type="button"
                title={t("moveYear")}
                aria-expanded={open === "startDate"}
                onClick={() =>
                  setOpen(open === "startDate" ? null : "startDate")
                }
                className="-mx-0.5 rounded-control-sm px-2 py-0.5 font-medium text-foreground hover:bg-inlay"
              >
                {long(year.startDate)}
              </button>
            </PopoverAnchor>
            {open === "startDate" ? (
              <PopoverContent
                side="bottom"
                align="start"
                sideOffset={8}
                className="w-[320px] gap-2.5 p-3.5"
                onOpenAutoFocus={(e) => e.preventDefault()}
              >
                {picker("startDate", PHASES[0]!)}
              </PopoverContent>
            ) : null}
          </Popover>
          –<span className="px-2 py-0.5">{long(year.endDate)}</span>
        </span>
        <span className="ms-auto flex gap-2 pb-0.5">
          {offs.length ? (
            <button
              type="button"
              onClick={moveOffDays}
              className="inline-flex h-8 items-center gap-[7px] rounded-control px-[13px] type-control-strong bg-warning-subtle text-warning animate-in zoom-in-90 fade-in-0 hover:bg-[color-mix(in_oklab,var(--warning)_20%,transparent)]"
            >
              <i aria-hidden className="size-2 rounded-full bg-warning" />
              {t("offDays", { count: offs.length })}
            </button>
          ) : null}
          {changed ? (
            <button
              type="button"
              onClick={() => {
                onYear(proposed);
                lit(Object.keys(WORD) as MomentKey[]);
              }}
              className="inline-flex h-8 items-center gap-[7px] rounded-control px-[13px] type-control-strong text-muted-foreground animate-in zoom-in-90 fade-in-0 hover:bg-inlay hover:text-foreground"
            >
              <RotateCcw aria-hidden className="size-3.5" />
              {t("fusionsDates")}
            </button>
          ) : null}
        </span>
      </div>

      <div className="select-none rounded-surface bg-card px-[22px] pb-2.5 pt-3.5 max-sm:px-4">
        <div className="grid grid-cols-[150px_minmax(0,1fr)] max-sm:grid-cols-[96px_minmax(0,1fr)]">
          <span />
          <div className="relative h-[22px] type-meta text-muted-foreground">
            {months.map((m, index) => (
              <span
                key={m.iso}
                aria-hidden
                className={cn("absolute -translate-x-1/2 rtl:translate-x-1/2", index % 3 !== 0 && "max-sm:hidden")}
                style={{ insetInlineStart: `${m.label}%` }}
              >
                {monthName.format(new Date(`${m.iso}T12:00:00Z`))}
              </span>
            ))}
            {days.holidays
              .filter((h) => h.date >= year.startDate && h.date <= year.endDate)
              .map((h) => (
                <span
                  key={h.date}
                  title={h.name}
                  className="absolute bottom-0.5 size-[5px] -translate-x-1/2 rounded-full bg-warning opacity-75 rtl:translate-x-1/2"
                  style={{ insetInlineStart: `${pct(h.date)}%` }}
                />
              ))}
          </div>
        </div>
        {PHASES.map(lane)}
      </div>

      <div className="grid grid-cols-3 items-start gap-[18px] max-sm:grid-cols-1">
        {PHASES.map((phase) => (
          <Fragment key={phase.key}>{chapter(phase)}</Fragment>
        ))}
      </div>
    </div>
  );
}

/** One month of days: weekends dim, holidays dotted, the year's other dates ringed in their hue, days out of reach refused. */
function MonthPicker({
  year,
  moment,
  hue,
  name,
  days,
  range,
  onPick,
}: {
  year: YearPlanDto;
  moment: MomentKey;
  hue: string;
  name: string;
  days: DaysOff;
  range: [string | null, string];
  onPick: (iso: string) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const locale = useLocale();
  const current = at(year, moment);
  const [month, setMonth] = useState(current.slice(0, 7));
  const [lo, hi] = range;
  const first = `${month}-01`;
  const count = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)
  ).getUTCDate();
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const others = new Map<string, string>();
  for (const phase of phasesOf(year))
    for (const k of phase.moments)
      if (k !== moment && year[k]) others.set(year[k]!, phase.hue);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    dateFormatter({ weekday: "narrow" }, locale).format(
      new Date(Date.UTC(2024, 0, 1 + i))
    )
  );
  const heading = dateFormatter(
    { month: "long", year: "numeric" },
    locale
  ).format(new Date(`${first}T12:00:00Z`));
  const shift = (by: number) => {
    const d = new Date(
      Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1)
    );
    setMonth(d.toISOString().slice(0, 7));
  };
  const off =
    moment !== "startDate" && days.isOff(current)
      ? offReason(current, days, locale, (weekday) =>
          t("aWeekday", { weekday })
        )
      : null;
  const to = days.nextWorkingDay(current);

  return (
    <div className="grid gap-2.5" style={{ "--c": hue } as CSSProperties}>
      <span className="flex items-center gap-2 type-control text-muted-foreground">
        <i aria-hidden className="size-2 rounded-full bg-(--c)" />
        {name}
      </span>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label={t("previousMonth")}
          className="grid size-[30px] place-items-center rounded-control-sm text-muted-foreground hover:bg-inlay hover:text-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <b className="type-section-title">{heading}</b>
        <button
          type="button"
          onClick={() => shift(1)}
          aria-label={t("nextMonth")}
          className="grid size-[30px] place-items-center rounded-control-sm text-muted-foreground hover:bg-inlay hover:text-foreground"
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {weekdays.map((w, i) => (
          <span
            key={i}
            aria-hidden
            className="h-[18px] text-center type-meta text-muted-foreground/70"
          >
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
          const refused = (lo !== null && iso < lo) || iso > hi;
          const holiday = days.holidays.find((h) => h.date === iso);
          const selected = iso === current;
          const ring = others.get(iso);
          const label = [day(iso, locale), holiday?.name]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={iso}
              type="button"
              disabled={refused}
              onClick={() => onPick(iso)}
              title={holiday?.name}
              aria-label={label}
              aria-current={selected ? "date" : undefined}
              style={ring ? ({ "--c2": ring } as CSSProperties) : undefined}
              className={cn(
                "relative grid h-[34px] place-items-center rounded-control-sm type-control tabular-nums outline-none hover:bg-inlay focus-visible:ring-2 focus-visible:ring-primary",
                "disabled:cursor-not-allowed disabled:text-muted-foreground/30 disabled:hover:bg-transparent",
                days.isRestDay(iso) && "text-muted-foreground/70",
                holiday &&
                  "after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-warning",
                ring &&
                  "shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--c2)_70%,transparent)]",
                selected && "bg-(--c) font-bold text-background hover:bg-(--c)",
                selected &&
                  off &&
                  "shadow-[0_0_0_2px_var(--popover),0_0_0_4px_var(--warning)]"
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {off ? (
        <div className="flex items-center justify-between gap-2 rounded-control-sm bg-warning-subtle py-1.5 pe-1.5 ps-3 type-control text-warning">
          {t("dayOff", { why: off })}
          <button
            type="button"
            onClick={() => onPick(to)}
            className="h-7 whitespace-nowrap rounded-control-sm bg-warning px-2.5 type-meta-strong text-background"
          >
            {t("moveTo", { day: day(to, locale) })}
          </button>
        </div>
      ) : null}
      {moment === "startDate" ? (
        <span className="text-center type-meta text-muted-foreground">
          {t("everyDateMoves")}
        </span>
      ) : null}
    </div>
  );
}

/** Each chapter's picture: goal bars, two people talking, five stars. */
function Picture({
  phase,
  pair,
}: {
  phase: PhaseKey;
  pair: [string, string] | null;
}) {
  if (phase === "goals") {
    return (
      <svg width={150} height={80} viewBox="0 0 150 80" aria-hidden>
        {(
          [
            [0.9, 10],
            [0.55, 34],
            [0.75, 58],
          ] as const
        ).map(([fill, y]) => (
          <g key={y}>
            <rect
              x={10}
              y={y}
              width={130}
              height={12}
              rx={6}
              className="fill-inlay"
            />
            <rect
              x={10}
              y={y}
              width={130 * fill}
              height={12}
              rx={6}
              style={{ fill: "var(--c)" }}
            />
          </g>
        ))}
      </svg>
    );
  }
  if (phase === "reviews") {
    return (
      <svg width={150} height={80} viewBox="0 0 150 80" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            transform={`translate(${8 + i * 28},26) scale(1.1)`}
            d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"
            style={{ fill: i < 4 ? "var(--c)" : "var(--muted-foreground)" }}
            className={i < 4 ? undefined : "opacity-40"}
          />
        ))}
      </svg>
    );
  }
  // Two people talking, each a head and shoulders in their own hue, one bubble each (B-707).
  const hue = (who: string | undefined) =>
    who ? `var(--identity-${personHue(who)})` : "var(--muted-foreground)";
  const person = (who: string | undefined, x: number) => (
    <g style={{ fill: hue(who) }}>
      <circle cx={x} cy={44} r={12} />
      <path d={`M${x - 22} 80a22 20 0 0 1 44 0z`} />
    </g>
  );
  const bubble = (
    who: string | undefined,
    x: number,
    y: number,
    flip: boolean
  ) => (
    <g>
      <g style={{ fill: `color-mix(in oklab, ${hue(who)} 32%, var(--card))` }}>
        <rect x={x} y={y} width={34} height={20} rx={10} />
        <path
          d={
            flip
              ? `M${x + 25} ${y + 18}l5 8 -11-6z`
              : `M${x + 9} ${y + 18}l-5 8 11-6z`
          }
        />
      </g>
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx={x + 11 + i * 6}
          cy={y + 10}
          r={2}
          style={{ fill: hue(who) }}
        />
      ))}
    </g>
  );
  return (
    <svg width={150} height={80} viewBox="0 0 150 80" aria-hidden>
      {person(pair?.[0], 40)}
      {person(pair?.[1], 110)}
      {bubble(pair?.[0], 46, 2, false)}
      {bubble(pair?.[1], 70, 24, true)}
    </svg>
  );
}
