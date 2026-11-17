"use client";

import type { ElementType } from "react";
import type { MeasurementDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowRight, ArrowUp, TrendingUp } from "@repo/ds/icons";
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
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpen(record.parent!.ref)}
            className="inline-flex min-w-0 items-center gap-2 rounded-control bg-card px-2.5 py-1.5 text-start type-meta text-foreground hover:bg-section"
          >
            <ArrowUp aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{record.parent.title}</span>
          </button>
          <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
          <span className="type-meta text-muted-foreground">{t("thisGoal")}</span>
        </div>
      ) : record.kind !== "company" ? (
        <span className="inline-flex items-center gap-2 type-meta text-muted-foreground">
          <ArrowUp aria-hidden className="size-3.5" />
          {t("supportsNothingAbove")}
        </span>
      ) : null}
      {/* The sheet's own title styles would shrink it; the goal's title reads in the editorial face, as drawn (D-83). */}
      <Title className="type-page-title text-foreground" style={{ fontFamily: "var(--font-editorial)", fontSize: "1.625rem", lineHeight: 1.2, fontWeight: 500 }}>
        {record.title}
      </Title>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 type-meta text-muted-foreground">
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
        {status ? <GoalState status={status} since={record.source.status?.since} /> : null}
        {record.kind === "plan" && record.planWeight !== null ? (
          <span>{t("ofThePlan", { weight: Math.round(record.planWeight) })}</span>
        ) : null}
      </div>
      <p className="type-body text-muted-foreground">{record.source.node.measurementSummary}</p>
    </div>
  );
}

/**
 * The goal's year at a glance (D-76): the figure now, where it should be by now, the way to update it, over its line
 * against the pace. Before it runs (a draft plan, direction not yet published) the line is the pace alone.
 */
export function GoalHero({ record, onUpdate }: { record: ObjectiveRecord; onUpdate?: () => void }) {
  const t = useTranslations("objective.GoalPanel");
  const locale = useLocale();
  const today = todayIso();
  const progress = useObjectiveProgress(record.can.readProgressHistory ? record.ref.cycleId : null,
    record.can.readProgressHistory ? record.ref.objectiveId : null).data;
  const m = record.measurement;
  const derived = record.progress.has ? record.progress.derived : 0;
  const updates = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const milestones = progress?.milestones ?? [];
  const status = record.source.status?.value ?? null;

  let figure: string;
  let unitWord: string | null = null;
  if (m?.method === "WeightedMilestones") {
    figure = String(m.milestones.filter((ms) => ms.isCompleted).length);
    unitWord = t("ofMilestones", { count: m.milestones.length });
  } else if (m?.method === "NumericTarget") {
    figure = record.isExecuting && progress?.currentActual != null ? valueIn(m, progress.currentActual) : valueIn(m, m.baseline ?? 0);
    unitWord = record.isExecuting ? null : t("now");
  } else {
    figure = `${Math.round(derived)}%`;
    unitWord = t("done");
  }
  const sub = !record.isExecuting
    ? t("aimingFor", { target: m?.method === "NumericTarget" && m.target != null ? valueIn(m, m.target) : "100%", day: dayMonth(record.endDate, locale) })
    : today < record.endDate ? t("shouldBe", { value: progressIn(m, paceOn(record.startDate, record.endDate, today)) }) : null;

  return (
    <section className="grid gap-3 rounded-surface bg-card p-5" aria-label={t("theGoalsYear")}>
      <div className="flex items-end gap-3">
        <span className="type-metric-lg tabular-nums text-foreground">{figure}</span>
        {unitWord ? <span className="pb-1 type-meta text-muted-foreground">{unitWord}</span> : null}
        {sub ? <span className="pb-1 type-meta text-muted-foreground">{sub}</span> : null}
        {onUpdate ? (
          <Button size="sm" className="ms-auto" onClick={onUpdate}>
            <TrendingUp aria-hidden className="size-4" />
            {t("updateProgress")}
          </Button>
        ) : null}
      </div>
      <div className="relative pe-14">
        {m?.method !== "WeightedMilestones" ? (
          <>
            <span className="absolute end-0 top-[8%] -translate-y-1/2 type-meta tabular-nums text-muted-foreground">
              {m?.method === "NumericTarget" && m.target != null ? valueIn(m, m.target) : "100%"}
            </span>
            <span className="absolute end-0 top-[92%] -translate-y-1/2 type-meta tabular-nums text-muted-foreground">
              {m?.method === "NumericTarget" && m.baseline != null ? valueIn(m, m.baseline) : "0%"}
            </span>
          </>
        ) : null}
        <GoalLine
          start={record.startDate}
          end={record.endDate}
          today={today}
          updates={updates}
          milestones={m?.method === "WeightedMilestones" ? milestones : undefined}
          status={status}
          ghost={!record.isExecuting}
          height={m?.method === "WeightedMilestones" ? 120 : 168}
        />
        <GoalMonths start={record.startDate} end={record.endDate} />
      </div>
    </section>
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
        {people ? <span className="ms-auto type-meta text-muted-foreground">{t("peoplesGoalsSupportIt", { count: people })}</span> : null}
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
                <span className="truncate type-meta text-muted-foreground">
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

