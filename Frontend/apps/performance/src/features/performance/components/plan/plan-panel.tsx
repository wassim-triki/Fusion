"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUp, Check, Lightbulb, Pencil, Target } from "@repo/ds/icons";
import type { CycleSummaryDto, EmployeePlanDto, PlanGoalChangeDto, PlanObjectiveDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Button } from "@repo/ds/components/ui/button";
import { Said } from "@repo/ds/shell";
import { useAuth } from "@repo/auth";
import { GoalLine, PersonInitials } from "@repo/performance-ui";
import { performanceFailure } from "../../api/performance-failure";
import { useCycle, useDevelopmentPlan, useObjectiveProgress, usePlanDetail } from "../../api/use-performance";
import { GoalState } from "../objective-record/goal-state";
import { valueIn } from "../objective-record/goal-panel";
import { useObjectiveRecord } from "../objective-record/use-objective-record";
import { RequestUpdateAction } from "../update-requests/update-requests";
import { planShares, todayIso } from "../goals/goals-you";
import { dayMonth, firstName as firstOf } from "../year/year-words";
import { ExceptionalApproval, PlanDecision } from "./plan-decision";
import { latestReturn } from "./plan-lib";
import { CarriedFrom } from "../goals/carried-from";

const LANE = "grid grid-cols-[minmax(0,1fr)_340px_104px] items-center gap-[26px]";

/**
 * A team member's plan as a wide panel over where the manager was (D-109): the person and when it was sent, the
 * weights as one bar, each goal as a lane with its line, what it supports and what changed since a send-back,
 * development, the last note with its answer, and the decision at the top.
 */
export function PlanPanel({ cycleId, planId, onClose }: { cycleId: string; planId: string; onClose: () => void }) {
  const t = useTranslations("plan.PlanPanel");
  const [open, setOpen] = useState(true);
  const detail = usePlanDetail(cycleId, planId);
  const cycle = useCycle(cycleId);
  const plan = detail.data;

  let body: ReactNode;
  if (performanceFailure(detail.error).unavailable) body = <Unavailable title={t("unavailable")} />;
  else if (detail.error || cycle.error) body = <Unavailable title={t("couldNotLoad")} onRetry={() => { void detail.refetch(); void cycle.refetch(); }} />;
  else if (!plan || !cycle.data) body = <PanelLoading />;
  else body = <PlanSheet plan={plan} cycle={cycle.data.cycle} />;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setOpen(false);
        onClose();
      }}
    >
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden bg-inlay p-0 dark:bg-popover data-[side=right]:sm:max-w-[920px]">
        <SheetTitle className="sr-only">{plan?.employee.name ? t("sPlan", { name: plan.employee.name }) : t("plan")}</SheetTitle>
        <SheetDescription className="sr-only">{t("description")}</SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto px-[30px] pt-[26px] pb-[30px]">{body}</div>
      </SheetContent>
    </Sheet>
  );
}

/** The plan itself, parts a plan page can reuse: head and decision, weights, lanes, development, the last note. */
export function PlanSheet({ plan, cycle }: { plan: EmployeePlanDto; cycle: CycleSummaryDto }) {
  const [decided, setDecided] = useState(false);
  const name = plan.employee.name ?? "";
  const first = firstOf(name) || name;
  const shares = planShares(plan.objectives);
  const running = plan.isLocked;
  const record = useObjectiveRecord();
  const openGoal = (objectiveId: string) => record.open({ cycleId: plan.cycleId, objectiveId });

  return (
    <div className="grid gap-5">
      <PlanHead plan={plan} first={first} decided={decided} onApproved={() => setDecided(true)} />
      {decided && plan.state === "Approved" ? <Decided first={first} /> : null}
      <WeightBar goals={plan.objectives} shares={shares} onOpen={openGoal} />
      <div className="grid">
        {plan.objectives.map((goal, index) => (
          <PlanLane
            key={goal.id}
            goal={goal}
            cycleId={plan.cycleId}
            share={shares.get(goal.id) ?? 0}
            running={running}
            change={running ? null : plan.changesSinceReturn?.find((c) => c.objectiveId === goal.id) ?? null}
            first={index === 0}
            onOpen={() => openGoal(goal.id)}
          />
        ))}
      </div>
      <DevelopmentLine cycleId={cycle.id} employeeId={plan.employee.id} />
      {running ? null : <LastNote plan={plan} first={first} />}
    </div>
  );
}

/** Whose plan, when it was sent and how many times, and the decision opposite. */
function PlanHead({ plan, first, decided, onApproved }: { plan: EmployeePlanDto; first: string; decided: boolean; onApproved: () => void }) {
  const t = useTranslations("plan.PlanPanel");
  const locale = useLocale();
  const sends = plan.history.filter((h) => h.kind === "Submitted").length;
  const total = Math.round(plan.objectives.reduce((sum, goal) => sum + (goal.planWeight ?? 0), 0));
  const when =
    plan.state === "Approved" && plan.approvedAt
      ? t("approvedOn", { day: dayMonth(plan.approvedAt, locale) })
      : plan.state === "Submitted" && plan.submittedAt
        ? sends > 1 ? t("sentAgain", { day: dayMonth(plan.submittedAt, locale), count: sends }) : t("sent", { day: dayMonth(plan.submittedAt, locale) })
        : t("notSent");

  let actions: ReactNode = null;
  if (plan.canDecide && !decided) actions = <PlanDecision plan={plan} firstName={first} onApproved={onApproved} />;
  else if (plan.canApproveExceptionally) actions = <ExceptionalApproval plan={plan} firstName={first} />;
  else if (plan.canRequestUpdate) actions = <RequestUpdateAction cycleId={plan.cycleId} planId={plan.id} personName={first} size="default" />;

  return (
    <div className="flex flex-wrap items-center gap-[18px] pe-8">
      <PersonInitials name={plan.employee.name} size="xl" />
      <div className="grid min-w-0 gap-1">
        <h1 className="font-editorial text-[28px] leading-[1.15] font-medium tracking-[-0.01em] text-foreground">
          {t("title", { name: first, year: plan.cycleName })}
        </h1>
        <span className="text-[14px] text-muted-foreground">
          {when}
          {" · "}
          {t("goals", { count: plan.objectives.length })}
          {total > 0 ? <>{" · "}{t("weighted", { total })}</> : null}
        </span>
      </div>
      {actions ? <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Where the buttons were, once approved: what happened and what follows. */
function Decided({ first }: { first: string }) {
  const t = useTranslations("plan.PlanPanel");
  return (
    <div className="flex items-center gap-2 rounded-inset bg-card px-[18px] py-4 text-[14px] font-semibold text-success animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <Check aria-hidden className="size-[17px]" />
      {t("decided", { firstName: first })}
    </div>
  );
}

/** The weights as one bar: each goal's share, its width its weight. */
function WeightBar({ goals, shares, onOpen }: { goals: PlanObjectiveDto[]; shares: Map<string, number>; onOpen: (objectiveId: string) => void }) {
  if (goals.length === 0) return null;
  return (
    <div className="flex h-11 gap-[3px]">
      {goals.map((goal) => {
        const share = shares.get(goal.id) ?? 0;
        return (
          <button
            key={goal.id}
            type="button"
            onClick={() => onOpen(goal.id)}
            title={`${goal.title}, ${Math.round(share)}%`}
            style={{ flex: Math.max(share, 4) }}
            className="flex min-w-0 items-center gap-2 overflow-hidden rounded-[10px] bg-card px-3.5 text-[13px] whitespace-nowrap outline-none hover:ring-[1.5px] hover:ring-primary/60 hover:ring-inset focus-visible:ring-2 focus-visible:ring-ring dark:bg-inlay"
          >
            <b className="font-bold tabular-nums text-foreground">{Math.round(share)}%</b>
            <span className="truncate text-muted-foreground">{goal.title}</span>
          </button>
        );
      })}
    </div>
  );
}

/** What changed on a goal since the send-back, in a few words. */
export function changeWords(change: PlanGoalChangeDto, t: (key: string, values?: Record<string, string>) => string): string {
  if (change.kind === "added") return t("chgAdded");
  if (change.kind === "removed") return t("chgRemoved");
  const field = change.fields[0];
  if (!field) return t("chgChanged");
  if (field.field === "weight") return t("chgWeight", { before: field.before ?? "–", after: field.after ?? "–" });
  return field.field === "measure" ? t("chgMeasure") : t("chgTitle");
}

/** Where the measure starts and where it should land, in its own units. */
function ends(goal: PlanObjectiveDto): { from: string; to: string } {
  const m = goal.measurement;
  if (m?.method === "NumericTarget" && m.baseline != null && m.target != null) return { from: valueIn(m, m.baseline), to: valueIn(m, m.target) };
  return { from: "0%", to: "100%" };
}

/** The measure as a sentence: from where to where, by when. */
export function measureWords(goal: PlanObjectiveDto, t: (key: string, values?: Record<string, string | number>) => string, locale?: string): string {
  const m = goal.measurement;
  const day = dayMonth(goal.endDate, locale);
  if (m?.method === "WeightedMilestones") return t("milestonesBy", { count: m.milestones.length, day });
  if (m?.method === "NumericTarget" && m.baseline != null && m.target != null) {
    const unit = m.unit?.trim().replace(/^%\s*/, "") ?? "";
    return t("fromTo", { from: valueIn(m, m.baseline), to: valueIn(m, m.target), what: unit && !/^%$/.test(m.unit ?? "") && m.unit?.startsWith("%") ? ` ${unit}` : "", day });
  }
  return t("doneBy", { day });
}

/** One goal: what it is and what it supports, its line (or its milestones), and its share of the plan. */
function PlanLane({ goal, cycleId, share, running, change, first, onOpen }: {
  goal: PlanObjectiveDto;
  cycleId: string;
  share: number;
  running: boolean;
  change: PlanGoalChangeDto | null;
  first: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("plan.PlanPanel");
  const locale = useLocale();
  const progress = useObjectiveProgress(running ? cycleId : null, running ? goal.id : null).data;
  const updates = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const milestones = goal.measurement?.method === "WeightedMilestones" ? goal.measurement.milestones : null;
  const parent = goal.directionPath.at(-1);
  const today = todayIso();

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        LANE,
        "rounded-[18px] px-2.5 py-[18px] text-start outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-inlay",
        !first && "shadow-[0_-1px_0_var(--border)]"
      )}
    >
      <div className="grid min-w-0 gap-2">
        <span className="text-[16.5px] leading-[1.3] font-semibold text-foreground">{goal.title}</span>
        {goal.description ? <span className="line-clamp-2 text-[13px] leading-[1.45] text-muted-foreground">{goal.description}</span> : null}
        <CarriedFrom goal={goal} />
        <span className="flex flex-wrap items-baseline gap-x-1.5 text-[13.5px] text-foreground">
          <Target aria-hidden className="size-[14px] shrink-0 translate-y-[2px] text-primary-ink" />
          {measureWords(goal, t as never, locale)}
        </span>
        <span className="flex flex-wrap items-center gap-3">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted-foreground" title={goal.directionPath.join(" › ")}>
            <ArrowUp aria-hidden className="size-[13px] shrink-0" />
            {parent ? (
              <span className="truncate">
                {t("supports")} <b className="font-medium text-foreground">{parent}</b>
              </span>
            ) : t("ownGoal")}
          </span>
          {change ? (
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-primary/15 px-[9px] py-[3px] text-[12.5px] font-semibold text-primary-ink">
              <Pencil aria-hidden className="size-[13px]" />
              {changeWords(change, t as never)}
            </span>
          ) : null}
        </span>
      </div>
      {milestones ? (
        <div className="flex gap-1">
          {milestones.map((m) => (
            <div key={m.id} className="grid min-w-0 flex-1 gap-[5px]">
              <i aria-hidden className={cn("h-2 rounded-[3px]", running && m.isCompleted ? "bg-success" : "bg-muted-foreground/20")} />
              <span title={m.title} className="truncate text-[11.5px] text-muted-foreground">
                {m.dueDate ? `${m.title}, ${dayMonth(m.dueDate, locale)}` : m.title}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-1">
          <div className="flex justify-between text-[11.5px] tabular-nums text-muted-foreground">
            <span>{ends(goal).from}</span>
            <span className="font-semibold text-foreground">{ends(goal).to}</span>
          </div>
          <GoalLine start={goal.startDate} end={goal.endDate} today={today} updates={running ? updates : []} status={running ? goal.status : null}
            height={50} ghost={!running} pace={running} />
          <div className="flex justify-between text-[11.5px] text-muted-foreground">
            <span>{dayMonth(goal.startDate, locale)}</span>
            <span>{dayMonth(goal.endDate, locale)}</span>
          </div>
        </div>
      )}
      <div className="grid justify-items-end gap-0.5 text-end">
        <b className="font-editorial text-[30px] leading-none font-medium tabular-nums text-foreground">{Math.round(share)}%</b>
        <small className="text-[12px] text-muted-foreground">{t("ofThePlan")}</small>
        {running && goal.status ? <GoalState status={goal.status} since={goal.statusSince} className="mt-1" /> : null}
      </div>
    </button>
  );
}

/** Development in one line, under the goals. */
function DevelopmentLine({ cycleId, employeeId }: { cycleId: string; employeeId: string }) {
  const t = useTranslations("plan.PlanPanel");
  const locale = useLocale();
  const goals = useDevelopmentPlan(cycleId, employeeId).data?.goals ?? [];
  if (goals.length === 0) return null;
  return (
    <div className="flex items-start gap-3 px-2.5 py-1 text-[14px]">
      <Lightbulb aria-hidden className="mt-0.5 size-[17px] shrink-0 text-muted-foreground" />
      <span>
        <b className="font-semibold text-foreground">{t("development")}</b>{" "}
        <span className="text-muted-foreground">
          {goals.map((goal) => (goal.targetDate ? t("devBy", { title: goal.title, day: dayMonth(goal.targetDate, locale) }) : goal.title)).join(" · ")}
        </span>
      </span>
    </div>
  );
}

/** The last send-back: the note, and what came of each thing asked. */
function LastNote({ plan, first }: { plan: EmployeePlanDto; first: string }) {
  const t = useTranslations("plan.PlanPanel");
  const locale = useLocale();
  const { user } = useAuth();
  const sentBack = latestReturn(plan);
  if (!sentBack || (!sentBack.feedback && sentBack.changeRequests.length === 0)) return null;
  const yours = user?.employeeId != null && sentBack.actorEmployeeId === user.employeeId;
  const changed = plan.state === "Submitted" ? plan.changesSinceReturn?.length ?? 0 : 0;
  return (
    <div className="grid gap-2 rounded-inset bg-card px-4 py-3.5 dark:bg-inlay">
      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <PersonInitials name={sentBack.actorName} size="xs" />
        {yours ? t("yourNote", { day: dayMonth(sentBack.decidedAt, locale) }) : t("theirNote", { name: sentBack.actorName ?? "", day: dayMonth(sentBack.decidedAt, locale) })}
      </span>
      {sentBack.feedback ? <Said className="font-editorial text-[15.5px] leading-[1.5] italic">“{sentBack.feedback}”</Said> : null}
      {sentBack.changeRequests.map((request) => (
        <span key={request.id} className="grid gap-0.5 text-[13.5px]">
          <span className="text-muted-foreground">{request.objectiveTitle}: {request.text}</span>
          {request.reply ? (
            <span className="flex items-center gap-2">
              <PersonInitials name={plan.employee.name} size="xs" />
              {t("answered", { firstName: first, reply: request.reply })}
            </span>
          ) : null}
        </span>
      ))}
      {plan.state === "Submitted" ? (
        <span className="flex items-center gap-2 text-[13.5px] text-foreground">
          <PersonInitials name={plan.employee.name} size="xs" />
          {changed > 0 ? t("changedSince", { firstName: first, count: changed }) : t("nothingChanged", { firstName: first })}
        </span>
      ) : null}
    </div>
  );
}

function PanelLoading() {
  return (
    <div className="grid gap-5" aria-busy>
      <div className="flex items-center gap-[18px]">
        <Skeleton className="size-14 rounded-full" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-7 w-72" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <Skeleton className="h-11 w-full rounded-[10px]" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-[92px] w-full rounded-[18px]" />
      ))}
    </div>
  );
}

function Unavailable({ title, onRetry }: { title: string; onRetry?: () => void }) {
  const t = useTranslations("plan.PlanPanel");
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <p className="type-panel-title text-foreground">{title}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("tryAgain")}
        </Button>
      ) : null}
    </div>
  );
}
