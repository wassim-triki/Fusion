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
import { Button, Skeleton } from "@repo/ds";
import { CircleCheck } from "@repo/ds/icons";
import { formatPercent } from "@repo/ds/lib/numbers";
import { StateWord } from "@repo/ds/shell";
import { GoalLine } from "@repo/performance-ui";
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

/** "21 now · 25 → 15 incidents" for a number to reach, else how far it is ("58% done"). */
function measure(goal: PersonSummaryObjectiveDto, t: ReturnType<typeof useTranslations<"home.year">>, locale: string): string | null {
  if (goal.measure?.includes("→") && goal.current !== null) return t("numeric", { current: goal.current, measure: goal.measure });
  return goal.progress !== null ? t("done", { percent: formatPercent(Math.round(goal.progress) / 100, undefined, locale) }) : null;
}

type Cycle = NonNullable<NonNullable<ReturnType<typeof useMyYear>["data"]>["currentCycle"]>;

const goalHref = (cycle: Cycle, goal: PersonSummaryObjectiveDto) =>
  goal.href ? `${GOALS}?cycle=${cycle.cycleId}&objective=${goal.objectiveId}` : GOALS;

/** A goal's state (D-96) and its measure in words, on one line. */
function GoalState({ goal }: { goal: PersonSummaryObjectiveDto }) {
  const t = useTranslations("home.year");
  const locale = useLocale();
  const words = measure(goal, t, locale);
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12.5px] text-muted-foreground">
      {goal.status ? <StateWord tone={TONE[goal.status]}>{t(`state.${goal.status}`)}</StateWord> : <span>{t("noState")}</span>}
      {words ? <span>{words}</span> : null}
    </span>
  );
}

function Line({ goal, height }: { goal: PersonSummaryObjectiveDto; height: number }) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <GoalLine start={goal.startDate} end={goal.endDate} today={today} status={goal.status} height={height}
      updates={goal.line.map((point) => ({ recordedAt: point.at, resultingProgress: point.progress, status: null }))}
      ghost={goal.line.length === 0} dots={false} pace={false} />
  );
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
  if (cycle.planStatus !== "Approved" || cycle.objectives.length === 0)
    return <HomeCard id="your-year" title={t("title")} meta={meta} link={link} className="px-7 py-6"><PlanState cycle={cycle} /></HomeCard>;

  return (
    <HomeCard id="your-year" title={t("title")} meta={meta} link={link} className="px-7 py-6">
      <ul className="grid gap-7 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        {cycle.objectives.map((goal) => (
          <li key={goal.objectiveId} className="grid content-start gap-2">
            <a href={goalHref(cycle, goal)} className="font-editorial text-[16.5px] leading-snug text-foreground hover:underline">{goal.title}</a>
            <Line goal={goal} height={40} />
            <GoalState goal={goal} />
          </li>
        ))}
      </ul>
    </HomeCard>
  );
}

/**
 * The employee's lead in Home's band (D-148): their year's goals, each with its state and measure and its line at the
 * end, under "Your year" and, on a day with nothing for them, "Nothing needs you today".
 */
export function YourYearLead({ employeeId, quiet }: { employeeId: string | null | undefined; quiet: boolean }) {
  const t = useTranslations("home.year");
  const tq = useTranslations("home.quiet");
  const summary = useMyYear(employeeId, true);
  const cycle = summary.data?.currentCycle;
  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-3">
        <span className="type-meta text-muted-foreground">{cycle ? `${t("title")} · ${cycle.cycleName}` : t("title")}</span>
        {quiet ? (
          <span className="ms-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
            <CircleCheck aria-hidden className="size-3.5" />
            {tq("title")}
          </span>
        ) : null}
      </div>
      {summary.isPending ? (
        <div aria-label={t("loading")} className="grid gap-3 pt-2"><Skeleton className="h-12 w-full rounded-inset" /><Skeleton className="h-12 w-full rounded-inset" /></div>
      ) : summary.isError ? (
        <PageFailure error={summary.error} size="row" title={t("failed")} onRetry={() => summary.refetch()} />
      ) : !cycle?.isParticipant ? null : cycle.planStatus !== "Approved" || cycle.objectives.length === 0 ? (
        <div className="pt-2"><PlanState cycle={cycle} /></div>
      ) : (
        <ul className="grid">
          {cycle.objectives.map((goal) => (
            <li key={goal.objectiveId} className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-4 border-t border-border py-[13px] first:border-t-0">
              <span className="grid min-w-0 gap-1">
                <a href={goalHref(cycle, goal)} className="font-editorial text-[17px] leading-snug text-foreground hover:underline">{goal.title}</a>
                <GoalState goal={goal} />
              </span>
              <Line goal={goal} height={34} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
