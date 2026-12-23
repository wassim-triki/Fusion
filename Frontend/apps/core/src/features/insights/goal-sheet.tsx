"use client";

import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { ArrowUp, Check } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { StateWord } from "@repo/ds/shell";
import {
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  type GoalDetailDto,
  type InsightsTeamDto,
  type ObjectiveProgressDto,
  type ObjectiveStatus,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { GoalLine, GoalMonths, PersonInitials, STATUS_STROKE, paceOn } from "@repo/performance-ui";
import { useTranslations } from "next-intl";
import { useMemo, useState, type CSSProperties } from "react";

const TONE = { OnTrack: "ok", AtRisk: "warn", OffTrack: "bad" } as const satisfies Record<ObjectiveStatus, string>;

/** A long list of people's goals starts with this many. */
const FIRST = 8;

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/**
 * A goal opened over Insights, to read: how far it is, its year, and the teams' and people's goals under it. It reads like the goal's
 * own panel in Performance; changing the goal stays there. The path up and every goal under it open in the same sheet.
 */
export function GoalSheet({ cycleId, teams, goalId, open, onOpen, onClose }: {
  cycleId: string;
  /** The teams on the page, for the state each reported. */
  teams: InsightsTeamDto[];
  /** Stays set while the sheet closes, so it doesn't empty on its way out. */
  goalId: string | null;
  open: boolean;
  onOpen: (goalId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("insights.goal");
  const api = useMemo(() => createPerformanceApi(createPlatformApiClient()), []);
  const id = goalId ?? "none";
  const goal = useApiQuery(performanceQueryKeys.goal(cycleId, id), (signal) => api.getGoal(cycleId, id, signal), { enabled: goalId !== null });
  const canReadProgress = goal.data?.canReadProgressHistory ?? false;
  const progress = useApiQuery(
    performanceQueryKeys.objectiveProgress(cycleId, id),
    (signal) => api.getObjectiveProgress(cycleId, id, signal),
    { enabled: goalId !== null && canReadProgress }
  );
  const ready = goal.data && !(canReadProgress && progress.isLoading);

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden bg-inlay p-0 dark:bg-popover data-[side=right]:sm:max-w-[620px]">
        {goal.data && ready ? (
          <GoalBody key={goal.data.node.id} detail={goal.data} teams={teams} progress={progress.data ?? null} onOpen={onOpen} />
        ) : goal.error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <SheetTitle className="type-panel-title">{t("failed")}</SheetTitle>
            <SheetDescription className="sr-only">{t("failed")}</SheetDescription>
            <Button variant="outline" size="sm" onClick={() => void goal.refetch()}>{t("retry")}</Button>
          </div>
        ) : (
          <div className="grid gap-5 p-5 pe-14">
            <SheetTitle className="sr-only">{t("loading")}</SheetTitle>
            <SheetDescription className="sr-only">{t("loading")}</SheetDescription>
            <Skeleton className="h-8 w-3/5" />
            <Skeleton className="h-6 w-2/5" />
            <Skeleton className="h-64 w-full rounded-surface" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function GoalBody({ detail, teams, progress, onOpen }: { detail: GoalDetailDto; teams: InsightsTeamDto[]; progress: ObjectiveProgressDto | null; onOpen: (goalId: string) => void }) {
  const t = useTranslations("insights.goal");
  const [all, setAll] = useState(false);
  const { node, parent, measurement: m } = detail;
  const status = detail.status?.value ?? null;
  const teamGoals = detail.children
    .map((child) => ({
      id: child.id,
      title: child.title,
      ownerId: child.accountablePersonId,
      ownerName: child.accountablePersonName,
      sub: child.orgUnitName,
      progress: child.hasProgress ? child.derivedProgress : null,
      status: teams.find((team) => team.ownerId === child.accountablePersonId && team.name === child.orgUnitName)?.status ?? null,
    }))
    // Furthest behind first: they are why a goal is late.
    .sort((a, b) => (a.progress ?? -1) - (b.progress ?? -1));
  const peopleGoals = detail.alignedPlanObjectives
    .map((goal) => ({
      id: goal.objectiveId,
      title: goal.title,
      ownerId: goal.ownerId,
      ownerName: goal.ownerName,
      sub: goal.ownerName,
      progress: goal.progress,
      status: null,
    }))
    .sort((a, b) => (b.progress ?? -1) - (a.progress ?? -1));
  // Under a company goal the teams tell the story; its people's goals wait behind a button.
  const first = teamGoals.length ? 0 : FIRST;
  const shown = all ? peopleGoals : peopleGoals.slice(0, first);
  const today = todayIso();
  const pace = today < node.endDate ? paceOn(node.startDate, node.endDate, today) : null;
  return (
    <>
      <div className="grid gap-3 p-5 pe-14 pb-1">
        {parent ? (
          <button
            type="button"
            onClick={() => onOpen(parent.id)}
            className="inline-flex max-w-full min-w-0 items-center gap-1.5 justify-self-start rounded-detail text-start type-label text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowUp aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{parent.title}</span>
          </button>
        ) : null}
        {/* The sheet's own title styles would shrink it; the goal's title reads in the editorial face, as in Performance. */}
        <SheetTitle className="type-page-title text-foreground" style={{ fontFamily: "var(--font-editorial)", fontSize: "1.625rem", lineHeight: 1.2, fontWeight: 500, textWrap: "pretty" }}>
          {node.title}
        </SheetTitle>
        <SheetDescription className="sr-only">{t("about", { title: node.title })}</SheetDescription>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-label text-foreground">
          <span className="inline-flex items-center gap-2">
            <PersonInitials name={detail.accountable.name} id={detail.accountable.id} size="xs" />
            {detail.plan ? (
              <b className="font-semibold">{detail.accountable.name}</b>
            ) : (
              <span><b className="font-semibold">{node.orgUnitName ?? t("companyGoal")}</b>, {detail.accountable.name}</span>
            )}
          </span>
          {status ? <StateWord tone={TONE[status]}>{t(`status.${status}`)}</StateWord> : null}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <GoalYear node={node} measurement={m} progress={progress} status={status} reason={isRisky(status) ? (detail.status?.reason ?? null) : null} />
        {teamGoals.length ? <GoalsOnScale title={t("units")} goals={teamGoals} pace={pace} onOpen={onOpen} /> : null}
        {shown.length ? <GoalsOnScale title={t("people")} goals={shown} pace={pace} onOpen={onOpen} /> : null}
        {shown.length < peopleGoals.length ? (
          <Button variant="outline" size="sm" className="self-start" onClick={() => setAll(true)}>
            {t(teamGoals.length ? "showPeople" : "showAll", { count: peopleGoals.length })}
          </Button>
        ) : null}
      </div>
    </>
  );
}

const isRisky = (status: ObjectiveStatus | null) => status === "AtRisk" || status === "OffTrack";

interface ScaledGoal {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string | null;
  sub: string | null;
  progress: number | null;
  status: ObjectiveStatus | null;
}

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_15rem] items-center gap-5";

/**
 * The goals under the opened one, all on one scale: each owner stands where their goal has got to, and one dashed line
 * runs through them where every goal should be by today, as it does on the goal's own line above.
 */
function GoalsOnScale({ title, goals, pace, onOpen }: { title: string; goals: ScaledGoal[]; pace: number | null; onOpen: (goalId: string) => void }) {
  const t = useTranslations("insights.goal");
  return (
    <section className="grid gap-2 rounded-surface bg-popover p-surface dark:bg-card" aria-label={title}>
      <div className={COLUMNS}>
        <h3 className="type-section-title text-foreground">{title}</h3>
        {pace !== null ? (
          <div className="relative me-4 h-5">
            <span className="absolute -translate-x-1/2 whitespace-nowrap rtl:translate-x-1/2 type-meta text-foreground" style={{ insetInlineStart: `${Math.min(pace, 78)}%` }}>
              {t("expectedToday")}
            </span>
          </div>
        ) : null}
      </div>
      <div className="relative">
        {pace !== null ? (
          <div aria-hidden className={cn(COLUMNS, "pointer-events-none absolute inset-0 !items-stretch")}>
            <span />
            <div className="relative me-4">
              <span className="absolute inset-y-0 border-s border-dashed border-foreground/60" style={{ insetInlineStart: `${pace}%` }} />
            </div>
          </div>
        ) : null}
        <ul className="grid">
          {goals.map((goal) => {
            // The state its owner reported; without one, green once it is met.
            const colour = goal.status ? STATUS_STROKE[goal.status] : (goal.progress ?? 0) >= 100 ? "var(--success)" : "var(--primary)";
            const at = Math.max(0, Math.min(100, goal.progress ?? 0));
            return (
              <li key={goal.id}>
                <button
                  type="button"
                  onClick={() => onOpen(goal.id)}
                  className={cn(COLUMNS, "group -mx-3 w-[calc(100%+1.5rem)] rounded-control px-3 py-2 text-start outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring")}
                >
                  <span className="grid min-w-0 gap-1">
                    <span className="truncate type-label font-semibold text-foreground">{goal.title}</span>
                    <span className="truncate type-label font-normal text-foreground">
                      {goal.sub}
                      {goal.status && isRisky(goal.status) ? <span className="sr-only">, {t(`status.${goal.status}`)}</span> : null}
                    </span>
                  </span>
                  <span className="relative me-4 h-9">
                    <span
                      aria-hidden
                      className="absolute inset-y-[9px] start-0 rounded-full"
                      style={{ width: `${at}%`, background: `color-mix(in oklab, ${colour} 32%, transparent)` }}
                    />
                    <span className="absolute inset-y-0 start-2.5 flex items-center type-meta-strong tabular-nums text-foreground">
                      {goal.progress === null ? "–" : `${Math.round(goal.progress)}%`}
                    </span>
                    <span
                      className="absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 rtl:translate-x-1/2"
                      style={{ insetInlineStart: `${Math.max(at, 24)}%`, "--tw-ring-color": colour } as CSSProperties}
                    >
                      <PersonInitials name={goal.ownerName} id={goal.ownerId} size="sm" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The figure now and where it should be by today, over the goal's line against its pace, then its steps. */
function GoalYear({ node, measurement: m, progress, status, reason }: {
  node: GoalDetailDto["node"];
  measurement: GoalDetailDto["measurement"];
  progress: ObjectiveProgressDto | null;
  status: ObjectiveStatus | null;
  /** What the owner wrote is in the way. */
  reason: string | null;
}) {
  const t = useTranslations("insights.goal");
  const format = useFormat();
  const today = todayIso();
  const numeric = m?.method === "NumericTarget" && m.baseline != null && m.target != null ? { from: m.baseline, to: m.target } : null;
  const staged = m?.method === "WeightedMilestones";
  const measured = (m?.unit ?? "").trim();
  const percent = measured.startsWith("%");
  const unit = numeric && measured && !percent ? measured : null;
  const value = (v: number) => `${format.number(v, { maximumFractionDigits: 1 })}${numeric && !percent && measured ? "" : "%"}`;

  const now = numeric ? (progress?.currentActual ?? numeric.from + ((numeric.to - numeric.from) * node.derivedProgress) / 100) : Math.round(node.derivedProgress);
  const pace = paceOn(node.startDate, node.endDate, today);
  // Nobody expects 17.4 clients: whole numbers, unless the whole way is only a few units.
  const due = numeric ? numeric.from + ((numeric.to - numeric.from) * pace) / 100 : pace;
  const expected = numeric && Math.abs(numeric.to - numeric.from) < 10 ? due : Math.round(due);
  const word = unit ? `${unit} ${t("now")}` : numeric ? t("now") : t("done");
  const steps = staged ? (progress?.milestones ?? []) : [];
  const updates = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

  return (
    <section className="grid gap-4 rounded-surface bg-popover p-surface dark:bg-card" aria-label={t("year")}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span className="type-moment-figure tabular-nums text-foreground">{value(now)}</span>
        <span className="min-w-0 flex-1 type-narrative text-foreground">
          {today < node.endDate && node.derivedProgress < 100 ? t("expected", { word, value: value(expected) }) : word}
        </span>
      </div>
      {reason ? <p className="type-body text-foreground">“{reason}”</p> : null}
      <div className={cn(!staged && "pe-14")}>
        <div className="relative">
          {!staged ? (
            <>
              <span className="absolute -end-14 top-[8%] -translate-y-1/2 type-meta tabular-nums text-foreground">{value(numeric?.to ?? 100)}</span>
              <span className="absolute -end-14 top-[92%] -translate-y-1/2 type-meta tabular-nums text-foreground">{value(numeric?.from ?? 0)}</span>
            </>
          ) : null}
          <GoalLine start={node.startDate} end={node.endDate} today={today} updates={updates} milestones={staged ? steps : undefined} status={status} height={staged ? 104 : 148} />
        </div>
        <GoalMonths start={node.startDate} end={node.endDate} />
      </div>
      {steps.length ? (
        <ul className="grid gap-1.5">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-3 rounded-control bg-inlay px-3.5 py-2.5">
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full", step.isCompleted ? "bg-success text-background" : "border-2 border-foreground/25")}>
                {step.isCompleted ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0 flex-1 type-label text-foreground">{step.title}</span>
              {!step.isCompleted && step.dueDate ? (
                <span className={cn("type-body-secondary", step.dueDate.slice(0, 10) < today ? "font-medium text-destructive" : "text-foreground")}>
                  {t(step.dueDate.slice(0, 10) < today ? "lateSince" : "dueOn", { day: format.date(step.dueDate) })}
                </span>
              ) : null}
              <span className="w-9 text-end type-body-secondary tabular-nums text-foreground">{Math.round(step.weight)}%</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
