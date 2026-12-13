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

/** One goal as a column (D-180): its title and state, its line against the pace, its progress, when it was last updated and the way to update it. */
function YearColumn({ cycle, goal }: { cycle: Cycle; goal: PersonSummaryObjectiveDto }) {
  const t = useTranslations("home.year");
  const tRow = useTranslations("home.row");
  const locale = useLocale();
  const day = dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale);
  const words = goal.measure?.includes("→") && goal.current !== null ? t("numeric", { current: goal.current, measure: goal.measure }) : null;
  return (
    <li className="grid content-start gap-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <a href={goalHref(cycle, goal)} className="min-w-0 flex-1 font-editorial text-[17px] leading-snug text-foreground hover:underline">{goal.title}</a>
        {goal.status ? <StateWord tone={TONE[goal.status]}>{t(`state.${goal.status}`)}</StateWord> : null}
      </div>
      <Line goal={goal} height={40} />
      <div className="flex items-baseline gap-2 text-[13px]">
        <span className="min-w-0 flex-1 text-muted-foreground">{words}</span>
        <span className="font-semibold tabular-nums text-foreground">
          {goal.progress === null ? "–" : formatPercent(Math.round(goal.progress) / 100, undefined, locale)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px] text-muted-foreground">
          {goal.lastProgressAt ? tRow("updated", { day: day.format(new Date(goal.lastProgressAt)) }) : tRow("noUpdate")}
        </span>
        <Button asChild size="sm" variant="secondary">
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

/** Where the plan stands before it's approved, with the way to write it. */
function PlanState({ cycle }: { cycle: Cycle }) {
  const t = useTranslations("home.year");
  const status = cycle.planStatus ?? "NotStarted";
  const writes = status === "NotStarted" || status === "Draft" || status === "ReturnedForChanges";
  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <p className="font-editorial text-[16.5px] text-foreground">{t(`plan.${status}`)}</p>
        {cycle.reviewerName ? <p className="type-meta text-muted-foreground">{t("approves", { name: cycle.reviewerName })}</p> : null}
      </div>
      {writes ? (
        <Button asChild variant="outline" size="sm" className="justify-self-start">
          <a href={GOALS}>{status === "NotStarted" ? t("start") : t("continue")}</a>
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Your year on Home (D-112, drawn by D-148): each of your goals as a column, its title, its line over the year and its
 * state with its measure in words; a goal opens its drawer. Before the plan is approved it says where the plan stands.
 */
export function YourYear({ employeeId, enabled }: { employeeId: string | null | undefined; enabled: boolean }) {
  const t = useTranslations("home.year");
  const locale = useLocale();
  const summary = useMyYear(employeeId, enabled);
  if (!enabled || !employeeId) return null;
  if (summary.isPending) {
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
  const meta = [cycle.cycleName, cycle.phase ? t(`phase.${cycle.phase}`) : null].filter(Boolean).join(" · ");
  const link = <HomeLink href={GOALS}>{t("goals")}</HomeLink>;
  if (cycle.objectives.length === 0)
    return <HomeCard id="your-year" title={t("title")} meta={meta} link={link} className="px-7 py-6"><PlanState cycle={cycle} /></HomeCard>;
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
  const percent = (value: number) => formatPercent(value / 100, undefined, locale);
  return (
    <HomeCard id="your-year" title={t("title")} meta={figure ? t("figure", { done: percent(figure.done), pace: percent(figure.pace) }) : meta} link={link} className="px-7 py-6">
      <ul className="grid gap-7 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        {cycle.objectives.map((goal) => <YearColumn key={goal.objectiveId} cycle={cycle} goal={goal} />)}
      </ul>
    </HomeCard>
  );
}
