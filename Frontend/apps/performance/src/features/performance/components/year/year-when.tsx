"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { YearPlanDto } from "@repo/api";
import { cn } from "@repo/ds";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@repo/ds/components/ui/popover";
import {
  personHue,
  personInitials,
} from "@repo/ds/components/ui/person-avatar";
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

const offMoments = (year: YearPlanDto, days: DaysOff) =>
  orderOf(year).filter(
    (k) => k !== "startDate" && k !== "endDate" && days.isOff(at(year, k))
  );

/**
 * When the year runs (B-676): the year as three chapters, every change made on the picture of time itself. The year's
 * start in the title moves everything; a phase drags along the year band; each date opens its month beside its
 * chapter, weekends dim, holidays dotted, the other dates ringed, days that would cross a neighbour refused. The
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
  const band = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    phase: Phase;
    x: number;
    base: YearPlanDto;
    days: number;
  } | null>(null);
  const [tip, setTip] = useState<{ text: string; at: number } | null>(null);

  const total = daysBetween(year.startDate, year.endDate) + 1;
  const pct = (iso: string) =>
    Math.max(
      0,
      Math.min(100, (daysBetween(year.startDate, iso) / total) * 100)
    );
  const name = (key: MomentKey) => t(`moment.${WORD[key]}`);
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

  // A phase dragged along the band: all its dates move together, never past their neighbours. The year's start stays.
  const grab = (phase: Phase) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = { phase, x: event.clientX, base: year, days: 0 };
      setOpen(null);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d || !band.current) return;
      const dx = (event.clientX - d.x) * (document.dir === "rtl" ? -1 : 1);
      let n = Math.round(
        (dx / band.current.getBoundingClientRect().width) * total
      );
      const keys = d.phase.moments.filter((k) => k !== "startDate");
      const order = orderOf(d.base);
      const lo = order[order.indexOf(keys[0]!) - 1]!,
        hi = order[order.indexOf(keys[keys.length - 1]!) + 1]!;
      n = Math.max(n, daysBetween(at(d.base, keys[0]!), at(d.base, lo)) + 1);
      n = Math.min(
        n,
        daysBetween(at(d.base, keys[keys.length - 1]!), at(d.base, hi)) - 1
      );
      if (n === d.days) return;
      d.days = n;
      const next = { ...d.base };
      for (const k of keys) next[k] = addDays(at(d.base, k), n);
      onYear(next);
      setTip({
        text: t("dragTip", {
          count: n,
          sign: n > 0 ? "+" : "",
          day: day(at(next, keys[0]!), locale),
        }),
        at: pct(at(next, keys[0]!)),
      });
    },
    onPointerUp: () => {
      drag.current = null;
      setTip(null);
    },
    onPointerCancel: () => {
      drag.current = null;
      setTip(null);
    },
  });

  const segment = (phase: Phase) => {
    const from = at(year, phase.moments[0]!);
    // Goals starts on the year's first day, pinned: it only stretches, so its grip sits on its moving end.
    const stretches = phase.moments[0] === "startDate";
    const moving = at(year, phase.moments.find((k) => k !== "startDate")!);
    const to =
      phase.key === "checkIn"
        ? addDays(from, CHECK_IN_DAYS)
        : at(year, phase.moments[phase.moments.length - 1]!);
    return (
      <span
        key={phase.key}
        role="slider"
        tabIndex={0}
        aria-label={t("dragPhase", { phase: t(`chapter.${phase.key}`) })}
        aria-valuetext={day(moving, locale)}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={daysBetween(year.startDate, moving)}
        {...grab(phase)}
        onPointerEnter={() => setHot(phase.key)}
        onPointerLeave={() => setHot(null)}
        className={cn(
          "absolute -top-[5px] grid h-6 min-w-6 touch-none place-items-center rounded-full outline-none transition-[box-shadow,transform] focus-visible:ring-2 focus-visible:ring-primary",
          stretches
            ? "cursor-ew-resize justify-items-end pe-2"
            : "cursor-grab active:cursor-grabbing",
          "shadow-[0_1px_3px_rgb(0_0_0/0.25)] hover:scale-y-110",
          hot === phase.key &&
            "shadow-[0_0_0_4px_color-mix(in_oklab,var(--c)_30%,transparent),0_1px_3px_rgb(0_0_0/0.25)]"
        )}
        style={
          {
            "--c": phase.hue,
            background: phase.hue,
            insetInlineStart: `${pct(from)}%`,
            width: `${pct(to) - pct(from)}%`,
          } as CSSProperties
        }
      >
        <span aria-hidden className="pointer-events-none flex gap-[3px]">
          {[0, 1, 2].map((i) => (
            <i
              key={i}
              className="h-2.5 w-0.5 rounded-full bg-[color-mix(in_oklab,var(--c)_45%,black)]"
            />
          ))}
        </span>
      </span>
    );
  };

  const months = Array.from({ length: 13 }, (_, i) => {
    const first = new Date(`${year.startDate}T00:00:00Z`);
    first.setUTCDate(1);
    first.setUTCMonth(first.getUTCMonth() + i);
    const iso = first.toISOString().slice(0, 10);
    return { iso, left: i === 0 ? 0 : pct(iso) };
  }).filter((m) => m.left <= 97);
  const monthName = dateFormatter({ month: "short" }, locale);
  const today = new Date().toISOString().slice(0, 10);

  const dateChip = (key: MomentKey, phase: Phase) => {
    const iso = at(year, key);
    const off = key !== "startDate" && days.isOff(iso);
    const target = phase.targets?.includes(key);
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
          open === key &&
            "bg-[color-mix(in_oklab,var(--foreground)_8%,var(--inlay))]",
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
            onPointerEnter={() => setHot(phase.key)}
            onPointerLeave={() => setHot(null)}
            style={{ "--c": phase.hue } as CSSProperties}
            className={cn(
              "group relative grid gap-3.5 rounded-surface bg-card p-5 transition-shadow",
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

  const between = (from: string | null, to: string | null) => (
    <div className="mt-[150px] grid place-items-center gap-1.5 text-center type-meta tabular-nums text-muted-foreground/70">
      <span
        aria-hidden
        className="h-0.5 w-[60px] bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_8px)]"
      />
      {from && to ? spanWords(from, to) : null}
      {from && to ? (
        <span
          aria-hidden
          className="h-0.5 w-[60px] bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_8px)]"
        />
      ) : null}
    </div>
  );
  const withCheckIn = hasCheckIn(year);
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

      <div
        ref={band}
        className="relative mb-[22px] mt-2 h-3.5 select-none rounded-full bg-inlay"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -top-2 h-[30px] w-0.5 rounded-full bg-foreground"
          style={{ insetInlineStart: `${pct(today)}%` }}
        />
        {phasesOf(year).map(segment)}
        {months.map((m) => (
          <span
            key={m.iso}
            aria-hidden
            className="absolute top-[22px] type-meta text-muted-foreground/70"
            style={{ insetInlineStart: `${m.left}%` }}
          >
            {monthName.format(new Date(`${m.iso}T12:00:00Z`))}
          </span>
        ))}
        {tip ? (
          <span
            className="pointer-events-none absolute -top-[34px] -translate-x-1/2 whitespace-nowrap rounded-control-sm bg-foreground px-[9px] py-[3px] type-meta-strong text-background rtl:translate-x-1/2"
            style={{ insetInlineStart: `${tip.at}%` }}
          >
            {tip.text}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-[1fr_92px_1fr_92px_1fr] items-start">
        {chapter(PHASES[0]!)}
        {withCheckIn
          ? between(year.planningEndsOn, year.midYearCheckInOn)
          : between(year.planningEndsOn, year.reviewOpensOn)}
        {chapter(PHASES[1]!)}
        {withCheckIn
          ? between(
              addDays(year.midYearCheckInOn!, CHECK_IN_DAYS),
              year.reviewOpensOn
            )
          : between(null, null)}
        {chapter(PHASES[2]!)}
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
  const offWhy = (iso: string) => {
    const holiday = days.holidays.find((h) => h.date === iso);
    if (holiday) return holiday.name;
    return days.isRestDay(iso)
      ? t("aWeekday", {
          weekday: dateFormatter({ weekday: "long" }, locale).format(
            new Date(`${iso}T12:00:00Z`)
          ),
        })
      : null;
  };
  const off =
    moment !== "startDate" && days.isOff(current) ? offWhy(current) : null;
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

/** Each chapter's picture: goal bars, a check-in between two people, five stars. */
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
  const face = (who: string | undefined, x: number) => {
    const hue = who
      ? `var(--identity-${personHue(who)})`
      : "var(--muted-foreground)";
    return (
      <g>
        <circle
          cx={x}
          cy={40}
          r={22}
          strokeWidth={2.5}
          style={{
            fill: `color-mix(in oklab, ${hue} 18%, var(--card))`,
            stroke: hue,
          }}
        />
        {who ? (
          <text
            x={x}
            y={45}
            textAnchor="middle"
            style={{ fill: hue, fontSize: 14, fontWeight: 600 }}
          >
            {personInitials(who)}
          </text>
        ) : null}
      </g>
    );
  };
  return (
    <svg width={150} height={80} viewBox="0 0 150 80" aria-hidden>
      {face(pair?.[0], 38)}
      <line
        x1={64}
        y1={40}
        x2={86}
        y2={40}
        strokeDasharray="2 5"
        strokeLinecap="round"
        strokeWidth={3}
        className="stroke-muted-foreground"
      />
      {face(pair?.[1], 112)}
    </svg>
  );
}
