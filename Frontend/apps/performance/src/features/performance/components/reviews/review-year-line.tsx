"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ObjectiveProgressDto, PerformanceReviewDto, ReviewItemAssessmentDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { ArrowLeft, ArrowRight, Check, Pause, Play } from "@repo/ds/icons";
import { Said } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useMyPlan, useObjectiveProgress } from "../../api/use-performance";
import { useReviewYear } from "../../api/use-review-work";
import { dayMonth } from "../year/year-words";
import { gradeOf, names } from "./review-form";

/** One thing that happened: a step she took on the goal, or what someone said, at its place on the line. */
interface Moment {
  key: string;
  at: number;
  iso: string;
  /** Whose face it wears; null for her own steps, which sit on the line. */
  by: { id: string | null; name: string };
  step: string | null;
  said: string | null;
  text: string;
  value: number;
  /** How far the face floats over the line, in px. */
  lift: number;
}

// The plot in percent of its height: where 0 and 100 sit.
const FLOOR = 86;
const CEILING = 28;
const x = (at: number, start: number, end: number) => 4 + ((at - start) / Math.max(1, end - start)) * 90;
const y = (value: number) => FLOOR - ((FLOOR - CEILING) * Math.min(100, Math.max(0, value))) / 100;

/** The goal whose year is worth drawing: one with steps taken comes first, then the furthest, then the heaviest. */
export function featuredGoal(goals: readonly ReviewItemAssessmentDto[]): ReviewItemAssessmentDto | null {
  const steps = (g: ReviewItemAssessmentDto) => (g.measurement?.milestones.some((m) => m.isCompleted) ? 1 : 0);
  return goals.filter((g) => g.hasProgress)
    .sort((a, b) => steps(b) - steps(a) || gradeOf(b, "manager") - gradeOf(a, "manager") || (b.weight ?? 0) - (a.weight ?? 0))[0] ?? null;
}

function pointsOf(progress: ObjectiveProgressDto | undefined, start: number, end: number) {
  const history = [...(progress?.history ?? [])].map((h) => ({ ...h, ms: Date.parse(h.recordedAt) }))
    .filter((h) => h.ms >= start && h.ms <= end).sort((a, b) => a.ms - b.ms);
  if (!history.some((h) => h.deltaProgress > 0)) return null;
  const first = history[0]!;
  const last = history[history.length - 1]!;
  return {
    history,
    line: [{ ms: start, value: Math.max(0, first.resultingProgress - first.deltaProgress) },
      ...history.map((h) => ({ ms: h.ms, value: h.resultingProgress })), { ms: end, value: last.resultingProgress }],
  };
}

/** How far along the goal was on a day, following the drawn curve. */
function valueAt(line: { ms: number; value: number }[], ms: number): number {
  const i = Math.max(1, line.findIndex((p) => p.ms >= ms));
  const [a, b] = [line[i - 1]!, line[i] ?? line[line.length - 1]!];
  const s = b.ms === a.ms ? 1 : Math.min(1, Math.max(0, (ms - a.ms) / (b.ms - a.ms)));
  return a.value + (b.value - a.value) * s * s * (3 - 2 * s);
}

/** Faces that would touch float higher; past two high, the later one is left out. */
function lifted(moments: Moment[], start: number, end: number): Moment[] {
  const placed: Moment[] = [];
  for (const m of moments) {
    if (m.step) { placed.push(m); continue; }
    const near = placed.filter((p) => !p.step && Math.abs(x(p.at, start, end) - x(m.at, start, end)) < 5.5).map((p) => p.lift);
    const lift = [66, 122].find((l) => !near.includes(l) && (l === 66 || m.value < 60));
    if (lift) placed.push({ ...m, lift });
  }
  return placed;
}

/**
 * The result over her year (the drawing the user picked, B-844): the level written large, and behind it the goal she took
 * furthest climbing through the year, with what people said on the days they said it. Without a goal's history, the level alone.
 */
export function ReviewResult({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const goals = record.items.filter((i) => i.kind === "Objective");
  const goal = featuredGoal(goals);
  const { reviewer } = names(record);
  const progress = useObjectiveProgress(goal ? record.cycleId : null, goal?.itemId ?? null);
  const year = useReviewYear(record.id);
  const plan = useMyPlan(record.cycleId);
  const start = Date.parse(record.periodStart);
  const end = Math.max(start + 1, Date.parse(record.finalizedAt ?? record.periodEnd));
  const drawn = useMemo(() => pointsOf(progress.data, start, end), [progress.data, start, end]);

  const moments = useMemo(() => {
    if (!drawn) return [];
    const at = (iso: string) => Date.parse(iso);
    const me = { id: record.subjectEmployeeId, name: record.subjectDisplayName };
    const base = { step: null, said: null, text: "", value: 0, lift: 0 };
    const agreed = plan.data?.plan?.history.filter((h) => h.kind === "Approved").pop();
    const steps = drawn.history.filter((h) => h.deltaProgress > 0 && (h.milestoneChanges.some((c) => c.completed) || h.contextNote));
    // Milestones are few by design; a counted goal has many updates, so only its biggest moves.
    const shown = steps.some((h) => h.milestoneChanges.length) ? steps : [...steps].sort((a, b) => b.deltaProgress - a.deltaProgress).slice(0, 4);
    const all: Moment[] = [
      ...shown.map((h) => {
        const step = h.milestoneChanges.find((c) => c.completed)?.title ?? `${Math.round(h.resultingProgress)}%`;
        return { ...base, key: h.id, at: h.ms, iso: h.recordedAt, by: me, step, said: h.contextNote, text: step, value: h.resultingProgress };
      }),
      ...(year.data ?? []).filter((i) => (i.kind === "praise" || i.kind === "feedback") && i.who && i.body).map((i) => (
        { ...base, key: i.key, at: at(i.at), iso: i.at, by: { id: i.whoId ?? null, name: i.who! }, said: i.body!, text: i.body! })),
      ...(agreed ? [{ ...base, key: "agreed", at: at(agreed.decidedAt), iso: agreed.decidedAt, by: { id: agreed.actorEmployeeId ?? null, name: agreed.actorName ?? reviewer },
        text: t("goalsAgreed", { count: goals.length }) }] : []),
    ].filter((m) => m.at >= start && m.at <= end)
      .map((m) => (m.step ? m : { ...m, value: valueAt(drawn.line, m.at) }))
      .sort((a, b) => a.at - b.at);
    return lifted(all, start, end);
  }, [drawn, year.data, plan.data, record, reviewer, goals.length, start, end, t]);

  if (goal && (progress.isLoading || year.isLoading || plan.isLoading)) {
    return (
      <section aria-busy className="relative h-[581px] rounded-surface bg-card">
        <Level record={record} className="absolute start-8 top-7" />
        <Skeleton className="absolute inset-x-8 bottom-8 h-16 rounded-inset" />
      </section>
    );
  }
  if (!goal || !drawn || !moments.length) {
    return <section className="rounded-surface bg-card p-8"><Level record={record} className="sm:w-[400px]" /></section>;
  }
  // The level sits over the quiet start of the line; a goal that moved early gets its own room under it.
  const over = valueAt(drawn.line, start + (end - start) * 0.45) <= 20;
  return (
    <section aria-label={t("yourYear")} className="relative overflow-hidden rounded-surface bg-card">
      <Level record={record} className={cn("p-6 pb-0 sm:px-8 sm:pt-7", over && "sm:absolute sm:start-0 sm:top-0 sm:z-[2] sm:w-[min(464px,46%)]")} />
      <YearLine line={drawn.line} moments={moments} start={start} end={end} goal={goal.title} subjectId={record.subjectEmployeeId} />
    </section>
  );
}

function Level({ record, className }: { record: PerformanceReviewDto; className?: string }) {
  const t = useTranslations("reviews.Letter");
  const { reviewer } = names(record);
  const scale = record.ratingScale;
  const at = scale.findIndex((l) => l.value === record.finalRating);
  const mine = scale.findIndex((l) => l.value === record.selfAssessment?.overallRating);
  const label = at >= 0 ? scale[at]!.label : "–";
  const lastYear = record.year?.lastResult?.label;
  return (
    <div className={className}>
      <p className={cn("type-moment text-foreground", label.length > 9 ? "text-[clamp(40px,4.6vw,56px)]" : "text-[clamp(52px,7vw,84px)] leading-none")}>{label}</p>
      <div className="mt-5 flex items-center gap-2.5 text-[15px] font-semibold text-foreground">
        <span className="flex">
          <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="md" className="ring-2 ring-card" />
          {mine >= 0 ? <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="md" className="-ms-2 ring-2 ring-card" /> : null}
        </span>
        {mine < 0 ? t("overallFrom", { name: reviewer }) : mine === at ? t("bothAgree", { name: reviewer }) : t("youSaidLevel", { level: scale[mine]!.label })}
      </div>
      <LevelBar at={at} levels={scale} className="mt-4.5 gap-[5px] [&>i]:h-[9px]" />
      <div className="mt-2 flex justify-between gap-4 text-[13px] text-muted-foreground">
        <span>{scale[0]?.label}</span>
        <span>{scale[scale.length - 1]?.label}</span>
      </div>
      {lastYear ? <p className="mt-2 text-[13px] font-semibold text-foreground">{t("lastYear", { label: lastYear })}</p> : null}
    </div>
  );
}

/** A level as steps of the scale, each a shade deeper up to the one reached, which is always the full colour. */
export function LevelBar({ at, levels, className }: { at: number; levels: readonly { value: number }[]; className?: string }) {
  return (
    <span aria-hidden className={cn("grid", className)} style={{ gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))` }}>
      {levels.map((l, i) => (
        <i key={l.value} className="rounded-full bg-inlay" style={i <= at ? { background: `color-mix(in oklab, var(--primary) ${Math.round(40 + (60 * (i + 1)) / (at + 1))}%, var(--card))` } : undefined} />
      ))}
    </span>
  );
}

function YearLine({ line, moments, start, end, goal, subjectId }: {
  line: { ms: number; value: number }[]; moments: Moment[]; start: number; end: number; goal: string; subjectId: string;
}) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const steps = moments.filter((m) => m.step);
  const peak = steps.reduce<Moment | null>((best, m) => (!best || m.value > best.value ? m : best), null);
  const landed = Math.max(0, moments.findIndex((m) => m.key === (peak ?? moments[moments.length - 1])!.key));
  const [picked, setPicked] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const current = Math.min(picked ?? landed, moments.length - 1);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  // Her year by itself, a moment at a time, ending back on her best one.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (current < moments.length - 1) setPicked(current + 1);
      else { setPicked(landed); setPlaying(false); }
    }, 2200);
    return () => clearTimeout(timer);
  }, [playing, current, landed, moments.length]);
  const go = (index: number) => { setPlaying(false); setPicked((index + moments.length) % moments.length); };

  const pts = line.map((p) => [x(p.ms, start, end), y(p.value)] as const);
  const path = pts.slice(1).reduce((d, [px, py], i) => {
    const [ax, ay] = pts[i]!;
    const k = (px - ax) / 2;
    return `${d}C${ax + k},${ay} ${px - k},${py} ${px},${py}`;
  }, `M${pts[0]![0]},${pts[0]![1]}`);
  const lastX = pts[pts.length - 1]![0];
  const months = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
    const list: { key: string; label: string; left: number }[] = [];
    for (let d = new Date(start); d.getTime() <= end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
      list.push({ key: d.toISOString(), label: format.format(d), left: x(d.getTime(), start, end) });
    }
    // The last month only when it has room before the edge of the line.
    return list.filter((m, i) => i === 0 || m.left - list[0]!.left > 4);
  }, [locale, start, end]);

  const moment = moments[current]!;
  const who = (m: Moment) => (m.by.id === subjectId ? t("you") : m.by.name);
  const byline = (m: Moment) => t("saidOn", { name: who(m), day: dayMonth(m.iso, locale) });
  return (
    <>
      {/* Time runs left to right in every language here, as on Fusion's charts. */}
      <div dir="ltr" className="relative h-[330px] sm:h-[440px]">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none"
          className="absolute inset-0 size-full transition-[clip-path] duration-[1800ms] ease-out" style={{ clipPath: open ? "inset(0 0 0 0)" : "inset(0 100% 0 0)" }}>
          <defs>
            <linearGradient id="year-area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--primary)" stopOpacity=".45" /><stop offset="1" stopColor="var(--primary)" stopOpacity=".05" />
            </linearGradient>
            <linearGradient id="year-line" gradientUnits="userSpaceOnUse" x1="0" x2="100" y1="0" y2="0">
              <stop stopColor="var(--primary)" /><stop offset=".72" stopColor="var(--primary)" />
              <stop offset=".88" stopColor={peak && peak.value >= 100 ? "var(--success)" : "var(--primary)"} />
            </linearGradient>
          </defs>
          <path d={`${path}L${lastX},91.5L${pts[0]![0]},91.5Z`} fill="url(#year-area)" />
          <path d={path} fill="none" stroke="url(#year-line)" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* Which goal the line is, in the room under its high end. */}
        {line[line.length - 1]!.value >= 40 ? (
          <p dir="auto" className="type-narrative absolute bottom-[12%] max-w-[36%] pe-4 text-end text-[clamp(14px,1.5vw,19px)] font-medium leading-tight text-foreground text-balance sm:max-w-[26%]"
            style={{ right: `${100 - lastX}%` }}>{goal}</p>
        ) : null}
        {months.map((m, i) => (
          <span key={m.key} className={cn("absolute bottom-2.5 -translate-x-1/2 text-[13px] text-muted-foreground", i % 2 && "max-sm:hidden")} style={{ left: `${m.left}%` }}>{m.label}</span>
        ))}
        {moments.map((m, i) => {
          const left = x(m.at, start, end);
          const done = m.step !== null && m.value >= 100;
          const on = i === current;
          const appear = { transitionDelay: `${Math.round(left * 16)}ms` };
          return (
            <span key={m.key} className={cn("transition-opacity duration-500", open ? "opacity-100" : "opacity-0")} style={appear}>
              {m.step ? (
                <span dir="auto" className={cn("absolute line-clamp-2 w-max max-w-[120px] text-sm font-semibold leading-tight text-foreground max-sm:hidden", done && "-translate-x-1/2")}
                  style={{ left: done ? `${left}%` : `calc(${left}% - 4px)`, top: `calc(${y(m.value)}% + ${done ? 38 : 18}px)` }}>{m.step}</span>
              ) : <i className="absolute w-0.5 -translate-x-1/2 bg-border" style={{ left: `${left}%`, top: `calc(${y(m.value)}% - ${m.lift}px)`, height: m.lift - 2 }} />}
              <button type="button" aria-pressed={on} aria-label={byline(m)} onClick={() => go(i)}
                className={cn("absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-3 focus-visible:ring-ring",
                  on ? "z-[3] scale-[1.22]" : "hover:scale-110")}
                style={{ left: `${left}%`, top: `calc(${y(m.value)}% - ${m.lift}px)` }}>
                {!m.step ? (
                  <PersonInitials name={m.by.name} id={m.by.id} size="lg" className={cn("size-9 ring-3 sm:size-11", on ? "ring-foreground" : "ring-card")} />
                ) : done ? (
                  <i className="grid size-8 place-items-center rounded-full bg-success text-card shadow-[0_0_0_11px_color-mix(in_oklab,var(--success)_22%,transparent)]"><Check aria-hidden className="size-4.5" strokeWidth={3} /></i>
                ) : <i className={cn("size-[18px] rounded-full border-4 border-card", on ? "bg-foreground shadow-[0_0_0_2px_var(--foreground)]" : "bg-primary shadow-[0_0_0_2px_var(--primary)]")} />}
              </button>
            </span>
          );
        })}
      </div>
      <div className="flex min-h-[140px] items-center gap-5 border-t border-border px-6 py-5 max-sm:flex-wrap sm:px-8">
        <PersonInitials name={moment.by.name} id={moment.by.id} size="xl" className="shrink-0" />
        <div key={moment.key} aria-live="polite" className="min-w-0 flex-1 animate-in fade-in-0 duration-300">
          {moment.said ? <Said className="text-[clamp(18px,2vw,24px)] font-medium leading-[1.35] text-balance">{moment.said}</Said>
            : <p className="type-narrative text-[clamp(18px,2vw,24px)] font-medium leading-[1.35] text-foreground">{moment.text}</p>}
          <p className="mt-1.5 text-sm font-semibold text-foreground">{byline(moment)}</p>
        </div>
        <div role="group" aria-label={t("yourYear")} className="flex shrink-0 gap-2 max-sm:w-full">
          <Button variant="outline" onClick={() => { if (playing) { setPlaying(false); } else { setPicked(0); setPlaying(true); } }}>
            {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{playing ? t("stop") : t("playYear")}
          </Button>
          <Button variant="outline" size="icon" aria-label={t("earlier")} onClick={() => go(current - 1)}><ArrowLeft aria-hidden className="size-4 rtl:rotate-180" /></Button>
          <Button variant="outline" size="icon" aria-label={t("later")} onClick={() => go(current + 1)}><ArrowRight aria-hidden className="size-4 rtl:rotate-180" /></Button>
        </div>
      </div>
    </>
  );
}
