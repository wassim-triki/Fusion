"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { PageFailure } from "@repo/auth";
import {
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  type ObjectiveStatus,
  type PersonSummaryObjectiveDto,
} from "@repo/api";
import { Button, Skeleton, cn } from "@repo/ds";
import { dateFormatter } from "@repo/ds/lib/dates";
import { formatPercent } from "@repo/ds/lib/numbers";
import { StateWord } from "@repo/ds/shell";
import { GoalLine, paceOn } from "@repo/performance-ui";
import { HomeCard, HomeLink } from "./home-card";

const GOALS = "/performance/goals";
const TONE: Record<ObjectiveStatus, "ok" | "warn" | "bad"> = { OnTrack: "ok", AtRisk: "warn", OffTrack: "bad" };

/** The viewer's own Performance summary (D-32): the same read Performance's person page uses. */
export function useMyYear(employeeId: string | null | undefined, enabled: boolean) {
  const api = useMemo(() => createPerformanceApi(createPlatformApiClient()), []);
  return useQuery({
    queryKey: performanceQueryKeys.personSummary(employeeId ?? "none"),
    queryFn: ({ signal }) => api.getPersonSummary(employeeId!, null, signal),
    enabled: enabled && Boolean(employeeId),
    staleTime: 60_000,
    retry: false,
  });
}

/** The goal drawer over Goals, ready to record progress (D-108). */
const updateHref = (cycleId: string, goal: PersonSummaryObjectiveDto) =>
  `${GOALS}?cycle=${cycleId}&objective=${goal.objectiveId}&mode=record`;

/** The goal that most needs an update: the furthest behind, else the first. */
function goalToUpdate(goals: PersonSummaryObjectiveDto[]): PersonSummaryObjectiveDto | null {
  return goals.find((goal) => goal.status === "OffTrack") ?? goals.find((goal) => goal.status === "AtRisk") ?? goals[0] ?? null;
}

/** Where Home's "Update a goal" leads: that goal's drawer ready to record, else Goals. */
export function useUpdateGoalHref(employeeId: string | null | undefined, enabled: boolean): string {
  const cycle = useMyYear(employeeId, enabled).data?.currentCycle;
  const goal = cycle?.planStatus === "Approved" ? goalToUpdate(cycle.objectives) : null;
  return cycle && goal ? updateHref(cycle.cycleId, goal) : GOALS;
}

/** Each goal's share of the plan: a weight someone chose, else an even share of what's left (D-40). */
function planShares(goals: PersonSummaryObjectiveDto[]): number[] {
  const chosen = goals.reduce((sum, goal) => sum + (goal.weight ?? 0), 0);
  const open = goals.filter((goal) => goal.weight === null).length;
  const even = open ? Math.max(0, 100 - chosen) / open : 0;
  return goals.map((goal) => Math.round(goal.weight ?? even));
}

type Cycle = NonNullable<NonNullable<ReturnType<typeof useMyYear>["data"]>["currentCycle"]>;

const goalHref = (cycle: Cycle, goal: PersonSummaryObjectiveDto) =>
  goal.href ? `${GOALS}?cycle=${cycle.cycleId}&objective=${goal.objectiveId}` : GOALS;

const isoToday = () => new Date().toISOString().slice(0, 10);

function Line({ goal, height }: { goal: PersonSummaryObjectiveDto; height: number }) {
  return (
    <GoalLine start={goal.startDate} end={goal.endDate} today={isoToday()} status={goal.status} height={height}
      updates={goal.line.map((point) => ({ recordedAt: point.at, resultingProgress: point.progress, status: null }))}
      ghost={goal.line.length === 0} dots={false} />
  );
}

/** One goal as a card: how far it is and its state, its title, its line against the pace, and the way to update it. The rows line up across the cards. */
function YearColumn({ cycle, goal, first }: { cycle: Cycle; goal: PersonSummaryObjectiveDto; first: boolean }) {
  const t = useTranslations("home.year");
  const tRow = useTranslations("home.row");
  const locale = useLocale();
  const day = dateFormatter({ day: "numeric", month: "short" }, locale);
  // An update can leave the progress where it was (a milestone not reached yet), so the line's last point counts too.
  const updatedAt = goal.lastProgressAt ?? goal.line.at(-1)?.at;
  return (
    <li className="row-span-4 grid grid-rows-subgrid gap-y-3 rounded-inset bg-inlay p-[18px]">
      <div className="flex items-center justify-between gap-3">
        <span className="font-editorial text-[28px] leading-none tabular-nums text-foreground">{formatPercent(Math.round(goal.progress ?? 0) / 100, undefined, locale)}</span>
        {goal.status ? <StateWord tone={TONE[goal.status]}>{t(`state.${goal.status}`)}</StateWord> : null}
      </div>
      <a href={goalHref(cycle, goal)} className="font-editorial text-[17px] leading-snug text-balance text-foreground hover:underline">{goal.title}</a>
      <Line goal={goal} height={64} />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="type-label text-foreground">{updatedAt ? tRow("updated", { day: day.format(new Date(updatedAt)) }) : tRow("noUpdate")}</span>
        <Button asChild size="sm" variant={first ? "default" : "outline"}>
          <a href={updateHref(cycle.cycleId, goal)}>{t("update")}</a>
        </Button>
      </div>
    </li>
  );
}

/** One goal's column once the year is in Review (D-184): its weight, title, how it ended and its grade from the measure (D-38). */
function GradeColumn({ cycle, goal, share }: { cycle: Cycle; goal: PersonSummaryObjectiveDto; share: number }) {
  const t = useTranslations("home.year");
  const locale = useLocale();
  const grade = goal.grade ?? 0;
  return (
    <li className="grid content-start gap-2.5 rounded-inset bg-inlay p-[18px]">
      <span className="type-meta-strong tabular-nums text-muted-foreground">{formatPercent(share / 100, undefined, locale)}</span>
      <a href={goalHref(cycle, goal)} className="font-editorial text-[17px] leading-snug text-foreground hover:underline">{goal.title}</a>
      <span className="type-label font-semibold text-foreground">{goal.measure}</span>
      <div className="flex items-center gap-3">
        <span role="img" aria-label={t("gradeOf", { grade: formatPercent(grade, undefined, locale) })} className="h-2 flex-1 overflow-hidden rounded-full bg-card">
          <span className={cn("block h-full rounded-full", grade >= 1 ? "bg-success" : "bg-warning")} style={{ width: `${Math.round(grade * 100)}%` }} />
        </span>
        <span className="type-label font-semibold tabular-nums text-foreground">{formatPercent(grade, undefined, locale)}</span>
      </div>
    </li>
  );
}

/** The year in one figure: each goal's progress by its weight (D-40), and where the year should be by now. */
function yearFigure(goals: PersonSummaryObjectiveDto[]): { done: number; pace: number } | null {
  if (goals.every((goal) => goal.progress === null)) return null;
  const shares = planShares(goals);
  const total = shares.reduce((sum, share) => sum + share, 0) || 1;
  const today = isoToday();
  const weighted = (value: (goal: PersonSummaryObjectiveDto) => number) =>
    Math.round(goals.reduce((sum, goal, index) => sum + value(goal) * (shares[index] ?? 0), 0) / total);
  return { done: weighted((goal) => goal.progress ?? 0), pace: weighted((goal) => paceOn(goal.startDate, goal.endDate, today)) };
}

/** Where the plan stands before it has a goal, as one line, with the way to write it. */
function PlanState({ cycle }: { cycle: Cycle }) {
  const t = useTranslations("home.year");
  const status = cycle.planStatus ?? "NotStarted";
  const writes = status === "NotStarted" || status === "Draft" || status === "ReturnedForChanges";
  return (
    <section id="your-year" data-slot="section" aria-labelledby="your-year-title" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-surface bg-card px-surface py-4">
      <h2 id="your-year-title" className="font-editorial text-[19px] font-medium text-foreground">{t("title")}</h2>
      <p className="min-w-0 flex-1 type-body text-foreground">{t(`plan.${status}`)}</p>
      {writes ? (
        <Button asChild variant="outline" size="sm">
          <a href={GOALS}>{t("start")}</a>
        </Button>
      ) : (
        <HomeLink href={GOALS}>{t("goals")}</HomeLink>
      )}
    </section>
  );
}

/**
 * Your year on Home (D-112, drawn by D-148): each of your goals as a column, its title, its line over the year and its
 * state with its measure in words; a goal opens its drawer. Before the plan is approved it says where the plan stands.
 */
/**
 * `quiet`: under a band that already reads whole, nothing shows until the year is known (no skeleton that then vanishes).
 * `asked`: Needs you already asks for the plan, so with no goal yet there's nothing to add here.
 */
export function YourYear({ employeeId, enabled, quiet = false, asked = false }: { employeeId: string | null | undefined; enabled: boolean; quiet?: boolean; asked?: boolean }) {
  const t = useTranslations("home.year");
  const locale = useLocale();
  const summary = useMyYear(employeeId, enabled);
  if (!enabled || !employeeId) return null;
  if (summary.isPending) {
    if (quiet) return null;
    return (
      <HomeCard title={t("title")}>
        <div aria-label={t("loading")} className="grid gap-7 sm:grid-cols-3"><Skeleton className="h-24 rounded-inset" /><Skeleton className="h-24 rounded-inset" /><Skeleton className="h-24 rounded-inset" /></div>
      </HomeCard>
    );
  }
  if (summary.isError) {
    return (
      <HomeCard id="your-year" title={t("title")}>
        <PageFailure error={summary.error} size="row" title={t("failed")} onRetry={() => summary.refetch()} />
      </HomeCard>
    );
  }
  const cycle = summary.data.currentCycle;
  if (!cycle?.isParticipant) return null;
  const meta = cycle.cycleName;
  const link = <HomeLink href={GOALS}>{t("goals")}</HomeLink>;
  if (cycle.objectives.length === 0)
    return asked ? null : <PlanState cycle={cycle} />;
  // While the plan is written (D-171): the same columns, each goal's share of the plan where its line will be.
  if (cycle.planStatus !== "Approved") {
    const shares = planShares(cycle.objectives);
    return (
      <HomeCard id="your-year" title={t("title")} meta={meta} link={link} className="px-7 py-6">
        <ul className="grid gap-7 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          {cycle.objectives.map((goal, index) => (
            <li key={goal.objectiveId} className="grid content-start gap-2.5">
              <a href={GOALS} className="font-editorial text-[16.5px] leading-snug text-foreground hover:underline">{goal.title}</a>
              <span aria-hidden className="h-2 rounded-full bg-inlay" />
              <span className="text-[12.5px] font-semibold text-muted-foreground">{t("shareOfPlan", { percent: shares[index] ?? 0 })}</span>
            </li>
          ))}
        </ul>
      </HomeCard>
    );
  }

  // Once the year is in Review (D-184), each goal says how it ended and its grade, and the plan's weighted grade sits at the right.
  if ((cycle.phase === "Review" || cycle.phase === "ResultsOut") && cycle.grade !== null) {
    const shares = planShares(cycle.objectives);
    return (
      <HomeCard id="your-year" title={t("title")} link={<span className="flex items-center gap-5"><span className="text-[14px] font-semibold text-foreground">{t("weightedGrade", { grade: formatPercent(cycle.grade, undefined, locale) })}</span>{link}</span>} className="px-7 py-6">
        <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          {cycle.objectives.map((goal, index) => <GradeColumn key={goal.objectiveId} cycle={cycle} goal={goal} share={shares[index] ?? 0} />)}
        </ul>
      </HomeCard>
    );
  }

  const figure = yearFigure(cycle.objectives);
  // The one goal to update first stands out, only when it is behind.
  const next = goalToUpdate(cycle.objectives);
  const behind = next?.status === "OffTrack" || next?.status === "AtRisk" ? next : null;
  const percent = (value: number) => formatPercent(value / 100, undefined, locale);
  return (
    <HomeCard id="your-year" title={t("title")} meta={figure ? <span className="text-foreground">{t("figure", { done: percent(figure.done), pace: percent(figure.pace) })}</span> : meta} link={link} className="px-7 py-6">
      <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
        {cycle.objectives.map((goal) => <YearColumn key={goal.objectiveId} cycle={cycle} goal={goal} first={goal === behind} />)}
      </ul>
    </HomeCard>
  );
}
