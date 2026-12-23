"use client";

import { useState, type ComponentProps, type ElementType, type ReactNode } from "react";
import type { MeasurementDto, ObjectiveStatus } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowUp, Check, TrendingUp } from "@repo/ds/icons";
import { Bar } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useLocale, useTranslations } from "next-intl";
import { useObjectiveProgress } from "../../api/use-performance";
import { dayMonth } from "../year/year-words";
import { GoalLine, GoalMonths, paceOn } from "@repo/performance-ui";
import { GoalState } from "./goal-state";
import type { ObjectiveRecord } from "./objective-record-model";
import type { ObjectiveRef } from "./objective-ref";


const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** A value in the measure's own units: "42.1%", "21 incidents". */
export function valueIn(measurement: Pick<MeasurementDto, "unit"> | null, value: number): string {
  const v = +value.toFixed(1);
  const unit = measurement?.unit?.trim();
  return !unit || unit === "%" || unit.startsWith("%") ? `${v}%` : `${v} ${unit}`;
}

/** Progress (0–100) back in the measure's units, for a numeric measure; else the percent. */
export function progressIn(measurement: MeasurementDto | null, progress: number): string {
  if (measurement?.method === "NumericTarget" && measurement.baseline != null && measurement.target != null)
    return valueIn(measurement, measurement.baseline + ((measurement.target - measurement.baseline) * progress) / 100);
  return `${Math.round(progress)}%`;
}

/**
 * The top of an opened goal (D-77, D-83): the path up to the company's goal, then the title, who owns it with its
 * state and its weight, and the measure in words.
 */
export function GoalHead({ record, onOpen, titleAs: Title = "h2" }: { record: ObjectiveRecord; onOpen: (ref: ObjectiveRef) => void; titleAs?: ElementType }) {
  const t = useTranslations("objective.GoalPanel");
  const status = record.source.status?.value ?? null;
  const plan = record.source.plan;
  const owner = plan?.owner.name ?? record.accountable.name ?? null;
  return (
    <div className="grid gap-3">
      {record.parent ? (
        <button
          type="button"
          onClick={() => onOpen(record.parent!.ref)}
          className="inline-flex max-w-full min-w-0 items-center gap-1.5 justify-self-start rounded-detail text-start type-label text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowUp aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{record.parent.title}</span>
        </button>
      ) : null}
      {/* The sheet's own title styles would shrink it; the goal's title reads in the editorial face, as drawn (D-83). */}
      <Title className="type-page-title text-foreground" style={{ fontFamily: "var(--font-editorial)", fontSize: "1.625rem", lineHeight: 1.2, fontWeight: 500, textWrap: "pretty" }}>
        {record.title}
      </Title>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-label text-foreground">
        <span className="inline-flex items-center gap-2">
          <PersonInitials name={owner} id={plan?.owner.id ?? record.accountable.id} size="xs" />
          {record.kind === "company" ? (
            <span><b className="font-semibold text-foreground">{t("companyGoal")}</b>, {owner}</span>
          ) : record.kind === "team" ? (
            <span><b className="font-semibold text-foreground">{record.source.node.orgUnitName ?? t("unitGoal")}</b>, {owner}</span>
          ) : (
            <b className="font-semibold text-foreground">{owner}</b>
          )}
        </span>
        {record.isExecuting && record.planWeight != null ? <span>{t("shareOfPlan", { weight: Math.round(record.planWeight) })}</span> : null}
        {status ? <GoalState status={status} since={null} /> : null}
      </div>
    </div>
  );
}

/** What the open update would make the goal, before it is saved. */
export interface GoalDraft {
  share: number;
  status: ObjectiveStatus;
}

/**
 * The goal's year at a glance (D-76): the figure now and where it should be by today, over its line against the pace,
 * then its steps. Updating happens here too: `form` takes the place of the steps, and the line and the figure move with
 * it before it's saved. Before it runs (a draft plan, direction not yet published) the line is the pace alone.
 */
export function GoalHero({ record, onUpdate, form }: { record: ObjectiveRecord; onUpdate?: () => void; form?: (onDraft: (draft: GoalDraft) => void) => ReactNode }) {
  const t = useTranslations("objective.GoalPanel");
  const locale = useLocale();
  const today = todayIso();
  const progress = useObjectiveProgress(record.can.readProgressHistory ? record.ref.cycleId : null,
    record.can.readProgressHistory ? record.ref.objectiveId : null).data;
  const [drafted, setDrafted] = useState<GoalDraft | null>(null);
  const draft = form ? drafted : null;
  const m = record.measurement;
  const numeric = m?.method === "NumericTarget";
  const staged = m?.method === "WeightedMilestones";
  const updates: ComponentProps<typeof GoalLine>["updates"] = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  if (draft) updates.push({ recordedAt: today, resultingProgress: draft.share, status: draft.status });
  const derived = draft ? draft.share : record.progress.has ? record.progress.derived : 0;

  // A number with a unit says it once, in the sentence: "10", then "days to approve now, 6.4 expected by today".
  const unit = numeric && m.unit && !m.unit.trim().startsWith("%") ? m.unit.trim() : null;
  const bare = unit ? { ...m!, unit: "" } : m;
  const plain = (text: string) => (unit ? text.replace(/%$/, "") : text);
  const figure = !numeric ? `${Math.round(derived)}%`
    : plain(draft ? progressIn(bare, draft.share)
      : valueIn(bare, record.isExecuting && progress?.currentActual != null ? progress.currentActual : (m.baseline ?? 0)));
  const word = unit ? `${unit} ${t("now")}` : numeric ? t("now") : t("done");
  const sentence = !record.isExecuting
    ? `${word}, ${t("aimingFor", { target: numeric && m.target != null ? plain(valueIn(bare, m.target)) : "100%", day: dayMonth(record.endDate, locale) })}`
    : today < record.endDate ? t("expected", { word, value: plain(progressIn(bare, paceOn(record.startDate, record.endDate, today))) }) : word;

  return (
    <section className="grid gap-4 rounded-surface bg-popover p-surface dark:bg-card" aria-label={t("theGoalsYear")}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span className="type-moment-figure tabular-nums text-foreground">{figure}</span>
        <span className="min-w-0 flex-1 type-narrative text-foreground">{sentence}</span>
        {onUpdate ? (
          <Button size="sm" onClick={onUpdate}>
            <TrendingUp aria-hidden className="size-4" />
            {t("updateProgress")}
          </Button>
        ) : null}
      </div>
      <div className={cn(!staged && "pe-14")}>
        <div className="relative">
        {!staged ? (
          <>
            <span className="absolute -end-14 top-[8%] -translate-y-1/2 type-meta tabular-nums text-foreground">
              {numeric && m.target != null ? plain(valueIn(bare, m.target)) : "100%"}
            </span>
            <span className="absolute -end-14 top-[92%] -translate-y-1/2 type-meta tabular-nums text-foreground">
              {numeric && m.baseline != null ? plain(valueIn(bare, m.baseline)) : "0%"}
            </span>
          </>
        ) : null}
        <GoalLine
          start={record.startDate}
          end={record.endDate}
          today={today}
          updates={updates}
          milestones={staged ? (progress?.milestones ?? []) : undefined}
          status={draft?.status ?? record.source.status?.value ?? null}
          ghost={!record.isExecuting}
          height={staged ? 104 : 148}
        />
        </div>
        <GoalMonths start={record.startDate} end={record.endDate} />
      </div>
      {form ? form(setDrafted) : staged && record.isExecuting ? (
        <ul className="grid gap-1.5">
          {(progress?.milestones ?? m.milestones).map((step) => (
            <li key={step.id} className="flex items-center gap-3 rounded-control bg-inlay px-3.5 py-2.5">
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full", step.isCompleted ? "bg-success text-background" : "border-2 border-foreground/25")}>
                {step.isCompleted ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0 flex-1 type-label text-foreground">{step.title}</span>
              <StepDue step={step} today={today} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** When a step is due, or that it is late, and what it counts for. */
export function StepDue({ step, today, done = step.isCompleted }: { step: { dueDate: string | null; weight: number; isCompleted: boolean }; today: string; done?: boolean }) {
  const t = useTranslations("objective.GoalPanel");
  const locale = useLocale();
  const late = !done && step.dueDate !== null && step.dueDate.slice(0, 10) < today;
  return (
    <span className="flex shrink-0 items-center gap-3 type-body-secondary tabular-nums text-foreground">
      {step.dueDate ? (
        <span className={cn(late && "font-medium text-destructive")}>{t(late ? "lateSince" : "dueOn", { day: dayMonth(step.dueDate, locale) })}</span>
      ) : null}
      <span className="w-9 text-end">{Math.round(step.weight)}%</span>
    </span>
  );
}

/** A company or unit goal's units carrying it, each with its progress (D-83). */
export function GoalUnits({ record, onOpen }: { record: ObjectiveRecord; onOpen: (ref: ObjectiveRef) => void }) {
  const t = useTranslations("objective.GoalPanel");
  if (record.kind === "plan" || record.children.length === 0) return null;
  const people = record.source.alignedPlanObjectives.length;
  return (
    <section className="grid gap-3">
      <div className="flex items-center gap-3">
        <h3 className="type-section-title text-foreground">{t("unitsCarryingIt")}</h3>
        {people ? <span className="ms-auto type-body-secondary text-foreground">{t("peoplesGoalsSupportIt", { count: people })}</span> : null}
      </div>
      <div className="grid divide-y divide-border">
        {record.children.map((child) => (
          <div key={child.id} className="py-1">
            <button
              type="button"
              onClick={() => onOpen({ cycleId: record.ref.cycleId, objectiveId: child.id })}
              className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[32px_minmax(0,1fr)_120px] items-center gap-3 rounded-control px-2 py-2.5 text-start hover:bg-section"
            >
              <PersonInitials name={child.accountablePersonName} id={child.accountablePersonId} size="md" />
              <span className="grid min-w-0 gap-0.5">
                <span className="type-narrative truncate text-foreground">{child.title}</span>
                <span className="truncate type-body-secondary text-foreground">
                  {[child.orgUnitName, child.accountablePersonName?.split(" ")[0]].filter(Boolean).join(", ")}
                </span>
              </span>
              <span className="grid gap-1.5">
                <span className="justify-self-end type-label tabular-nums">{child.hasProgress ? `${Math.round(child.derivedProgress)}%` : "–"}</span>
                <Bar value={child.hasProgress ? Math.min(100, child.derivedProgress) : 0} size="sm" label={child.title} />
              </span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

