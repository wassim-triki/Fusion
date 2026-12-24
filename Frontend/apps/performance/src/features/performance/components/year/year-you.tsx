"use client";

import { objectiveHref } from "@/lib/performance-routes";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { CyclePhase, ObjectiveStatus, PlanObjectiveDto } from "@repo/api";
import { Skeleton } from "@repo/ds";
import { CornerLeftUp } from "@repo/ds/icons";
import { Bar, type BarTone } from "@repo/ds/shell";
import { PraiseCard } from "@repo/performance-ui";
import { useMyPlan } from "../../api/use-performance";
import { usePraisePage } from "../../api/use-conversations";
import { REACTION_ICONS } from "../conversations/reaction-icons";
import { GoalState } from "../objective-record/goal-state";
import { dayMonth } from "./year-words";

const BAR: Record<ObjectiveStatus, BarTone> = { OnTrack: "ok", AtRisk: "warn", OffTrack: "bad" };

/**
 * The employee's half of the Year page (the style frame's `yearSecond` for Aicha): their goals with each one's line up
 * to the company's, read as weights while planning and as progress after, then the latest praise they received.
 */
export function YearYou({ cycleId, phase, employeeId }: { cycleId: string; phase: CyclePhase; employeeId: string }) {
  const t = useTranslations("year.YearYou");
  const plan = useMyPlan(cycleId);
  const praise = usePraisePage({ scope: "forMe", limit: 1 });
  const goals = plan.data?.plan?.objectives ?? [];
  const approved = plan.data?.plan?.state === "Approved";
  const latest = praise.data?.items[0];

  if (plan.isLoading)
    return (
      <section aria-busy className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
        <h2 className="type-section-title text-foreground">{t("yourGoals")}</h2>
        <div className="grid divide-y divide-border">
          {["w-72", "w-60", "w-80"].map((width) => (
            <div key={width} className="flex items-center gap-6 py-4">
              <div className="grid flex-1 gap-2.5"><Skeleton className={`h-4 ${width}`} /><Skeleton className="h-3.5 w-44" /></div>
              <Skeleton className="h-2 w-[220px] rounded-full" />
            </div>
          ))}
        </div>
      </section>
    );
  return (
    <>
      <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
        <div className="flex items-center">
          <h2 className="type-section-title text-foreground">{t("yourGoals")}</h2>
          <span className="ms-auto type-body text-muted-foreground">
            {goals.length === 0 ? null : approved ? t("done", { progress: Math.round(plan.data!.plan!.planProgress) }) : t("weights")}
          </span>
        </div>
        {goals.length ? (
          <div className="grid divide-y divide-border">
            {goals.map((goal) => (
              <div key={goal.id} className="py-1">
                <GoalRow goal={goal} cycleId={cycleId} weighting={!approved || phase === "Planning"} />
              </div>
            ))}
          </div>
        ) : (
          // D-48: before anything exists, the shape of what fills in.
          <div className="grid gap-2.5" aria-label={t("noGoalsYet")}>
            {[38, 52].map((width) => (
              <div key={width} className="grid gap-2 rounded-inset bg-inlay px-4 py-3.5">
                <div className="flex items-center">
                  <span className="h-3.5 rounded-full bg-muted-foreground/20" style={{ width: `${width}%` }} />
                  <span className="ms-auto h-3 w-12 rounded-full bg-muted-foreground/15" />
                </div>
                <span className="h-2.5 w-[62%] rounded-full bg-muted-foreground/15" />
              </div>
            ))}
          </div>
        )}
      </section>
      {latest ? (
        <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
          <h2 className="type-section-title text-foreground">{t("lately")}</h2>
          <PraiseCard praise={latest} reactionIcons={REACTION_ICONS} viewerEmployeeId={employeeId} quote />
        </section>
      ) : null}
    </>
  );
}

function GoalRow({ goal, cycleId, weighting }: { goal: PlanObjectiveDto; cycleId: string; weighting: boolean }) {
  const t = useTranslations("year.YearYou");
  const locale = useLocale();
  const status = goal.status ? { bar: BAR[goal.status] } : null;
  const progress = Math.round(goal.derivedProgress);
  return (
    <Link
      href={objectiveHref({ cycleId, objectiveId: goal.id })}
      className="-mx-3 grid grid-cols-[minmax(0,1fr)_220px] items-center gap-6 rounded-inset px-3 py-2.5 hover:bg-inlay max-sm:grid-cols-1 max-sm:gap-3"
    >
      <div className="grid min-w-0 gap-1">
        <span className="type-narrative truncate text-foreground max-sm:whitespace-normal">{goal.title}</span>
        <span className="truncate type-body text-muted-foreground">{goal.measurementSummary}</span>
        {goal.directionPath.length ? (
          <span className="flex min-w-0 items-center gap-1.5 type-control text-muted-foreground">
            <CornerLeftUp aria-hidden className="size-3.5 shrink-0" />
            <b className="truncate font-medium text-foreground/80">{goal.directionPath.at(-1)}</b>
            {goal.directionPath.length > 1 ? <span className="truncate">{t("under", { goal: goal.directionPath[0]! })}</span> : null}
          </span>
        ) : null}
      </div>
      {weighting ? (
        <span className="justify-self-end type-subsection-title tabular-nums">{goal.planWeight === null ? "–" : `${Math.round(goal.planWeight)}%`}</span>
      ) : (
        <div className="grid gap-[7px]">
          <div className="flex items-center justify-between">
            {status ? (
              <GoalState status={goal.status!} since={goal.statusSince} />
            ) : (
              <span className="type-control text-muted-foreground">{goal.lastProgressAt ? t("updated", { day: dayMonth(goal.lastProgressAt, locale) }) : t("noUpdateYet")}</span>
            )}
            <span className="type-body tabular-nums">{progress}%</span>
          </div>
          <Bar value={progress} tone={status?.bar ?? "primary"} label={goal.title} />
        </div>
      )}
    </Link>
  );
}
