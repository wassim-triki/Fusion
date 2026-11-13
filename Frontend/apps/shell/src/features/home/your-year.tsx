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
import { Target } from "@repo/ds/icons";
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

/**
 * Your year on Home (D-112): each of your goals as its line over the year against the pace, its state (D-96) and its
 * measure in words. A goal opens its drawer; Update progress opens it ready to record (D-108). Wide in the work column
 * for someone without a team, a side card otherwise. Before the plan is approved it says where the plan stands.
 */
export function YourYear({ employeeId, enabled, wide = false }: { employeeId: string | null | undefined; enabled: boolean; wide?: boolean }) {
  const t = useTranslations("home.year");
  const locale = useLocale();
  const summary = useMyYear(employeeId, enabled);
  if (!enabled || !employeeId) return null;
  if (summary.isPending) {
    return (
      <HomeCard title={t("title")}>
        <div aria-label={t("loading")} className="grid gap-3"><Skeleton className="h-14 w-full rounded-inset" /><Skeleton className="h-14 w-full rounded-inset" /></div>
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
  const status = cycle.planStatus ?? "NotStarted";

  if (status !== "Approved" || cycle.objectives.length === 0) {
    const writes = status === "NotStarted" || status === "Draft" || status === "ReturnedForChanges";
    return (
      <HomeCard id="your-year" title={t("title")} meta={meta} link={link}>
        <div className="grid gap-1">
          <p className="font-editorial text-[15.5px] text-foreground">{t(`plan.${status}`)}</p>
          {cycle.reviewerName ? <p className="type-meta text-muted-foreground">{t("approves", { name: cycle.reviewerName })}</p> : null}
        </div>
        {writes ? (
          <Button asChild variant="outline" size="sm" className="justify-self-start">
            <a href={GOALS}>{status === "NotStarted" ? t("start") : t("continue")}</a>
          </Button>
        ) : null}
      </HomeCard>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const next = goalToUpdate(cycle.objectives)!;
  return (
    <HomeCard id="your-year" title={t("title")} meta={meta} link={link} className={wide ? "px-[26px] py-[22px]" : undefined}>
      <ul>
        {cycle.objectives.map((goal) => {
          const words = measure(goal, t, locale);
          return (
            <li key={goal.objectiveId} className={cn("grid items-center gap-x-4 gap-y-1 border-t border-border py-3 first:border-t-0 first:pt-0",
              wide ? "grid-cols-[minmax(0,1fr)_130px]" : "grid-cols-[96px_minmax(0,1fr)]")}>
              <a href={goal.href ? `${GOALS}?cycle=${cycle.cycleId}&objective=${goal.objectiveId}` : GOALS}
                className={cn("font-editorial text-[15.5px] text-foreground hover:underline", wide ? "" : "col-span-2")}>
                {goal.title}
              </a>
              <GoalLine start={goal.startDate} end={goal.endDate} today={today} status={goal.status} height={wide ? 36 : 30}
                updates={goal.line.map((point) => ({ recordedAt: point.at, resultingProgress: point.progress, status: null }))}
                ghost={goal.line.length === 0} dots={false} pace={false}
                className={wide ? "row-span-2 col-start-2 row-start-1" : undefined} />
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-muted-foreground">
                {goal.status ? <StateWord tone={TONE[goal.status]}>{t(`state.${goal.status}`)}</StateWord> : <span>{t("noState")}</span>}
                {words ? <span>{words}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
      {wide ? null : (
        <Button asChild variant="outline" size="sm" className="justify-self-start">
          <a href={updateHref(cycle.cycleId, next)}><Target data-icon="inline-start" aria-hidden />{t("update")}</a>
        </Button>
      )}
    </HomeCard>
  );
}
