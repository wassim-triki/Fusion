"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Check,
  Flag,
  PieChart,
  Target,
} from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import type { ObjectiveRecord } from "../objective-record-model";

/*
 * The goal's facts as the October drawer drew them (b4075ba5), brought back: a Measurement card of icon tiles and its
 * steps, then the goal's window and its share of the plan side by side.
 */

const TILE = "rounded-surface bg-inlay p-3.5";
const DISC =
  "flex shrink-0 items-center justify-center rounded-full bg-card text-foreground/75";

function RecordCard({
  icon,
  title,
  subtitle,
  children,
  className,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-surface bg-popover p-4 dark:bg-card",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-inlay text-foreground/75">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="type-subsection-title text-foreground">{title}</p>
          <p className="mt-0.5 type-control text-foreground/75">{subtitle}</p>
        </div>
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </section>
  );
}

function MiniFact({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className={TILE}>
      <div className="flex items-start gap-2.5">
        <span className={cn(DISC, "size-9")}>{icon}</span>
        <div className="min-w-0">
          <p className="type-eyebrow text-foreground/75">{label}</p>
          <p className="mt-1 type-control-strong text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}

export function DetailsSection({ record }: { record: ObjectiveRecord }) {
  const t = useTranslations("objective.DetailsSection");
  const format = useFormat();
  const m = record.measurement;
  const steps = m?.method === "WeightedMilestones" ? m.milestones : [];
  const method = !m
    ? "–"
    : m.method === "NumericTarget"
      ? t("number")
      : m.method === "WeightedMilestones"
        ? t("stepsMethod")
        : t("byHand");
  const down =
    m?.direction === "Decrease" ||
    (m?.baseline != null && m?.target != null && m.target < m.baseline);

  return (
    <div className="grid gap-3">
      <RecordCard
        icon={<BarChart3 className="size-5" aria-hidden />}
        title={t("measurement")}
        subtitle={
          steps.length ? t("stepCount", { count: steps.length }) : method
        }
      >
        {m?.method === "NumericTarget" ? (
          // The numbers alone: the card's subtitle already says it's a number, and the unit reads with the target.
          <div className="@container">
            <div className="grid gap-3 @xs:grid-cols-2">
              <MiniFact
                icon={<Flag className="size-4" aria-hidden />}
                label={t("from")}
                value={
                  <span className="tabular-nums">{m.baseline ?? "–"}</span>
                }
              />
              <MiniFact
                icon={<Target className="size-4" aria-hidden />}
                label={t("target")}
                value={
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    {down ? (
                      <ArrowDown aria-hidden className="size-3.5" />
                    ) : (
                      <ArrowUp aria-hidden className="size-3.5" />
                    )}
                    {m.target} {m.unit}
                  </span>
                }
              />
            </div>
          </div>
        ) : null}
        {steps.length ? (
          <ul className=" divide-y divide-border rounded-surface bg-inlay">
            {steps.map((step, i) => (
              <li
                key={step.id}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2.5"
              >
                <span
                  className={cn(
                    DISC,
                    "size-7",
                    step.isCompleted && "text-primary-ink"
                  )}
                >
                  {step.isCompleted ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    <span className="type-meta tabular-nums">{i + 1}</span>
                  )}
                </span>
                <span className="min-w-[8rem] flex-1 break-words type-control-strong text-foreground">
                  {step.title}
                </span>
                {step.dueDate ? (
                  <span className="type-control text-foreground/75">
                    {format.date(step.dueDate.slice(0, 10))}
                  </span>
                ) : null}
                <span className="w-10 shrink-0 text-end type-control tabular-nums text-foreground/75">
                  {Math.round(step.weight)}%
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </RecordCard>

      <div
        className={cn(
          "grid gap-3",
          record.planWeight != null && "grid-cols-[minmax(0,1fr)_11rem] max-sm:grid-cols-1"
        )}
      >
        <RecordCard
          icon={<CalendarDays className="size-5" aria-hidden />}
          title={t("timeline")}
          subtitle={windowLength(record.startDate, record.endDate, t)}
        >
          <WindowStrip
            start={record.startDate.slice(0, 10)}
            end={record.endDate.slice(0, 10)}
            format={format}
            t={t}
          />
        </RecordCard>
        {record.planWeight != null ? (
          <RecordCard
            icon={<PieChart className="size-5" aria-hidden />}
            title={t("planWeight")}
            subtitle={t("shareOfPlan")}
          >
            <div className="flex items-center justify-center pt-1">
              <WeightDonut value={record.planWeight} />
            </div>
          </RecordCard>
        ) : null}
      </div>
    </div>
  );
}

type T = ReturnType<typeof useTranslations<"objective.DetailsSection">>;

function windowLength(start: string, end: string, t: T) {
  const days =
    Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
  if (!Number.isFinite(days) || days <= 0) return "";
  return days < 60
    ? t("days", { count: days })
    : t("months", { count: Math.round(days / 30.44) });
}

/** The goal's window as a start → end line, today marked while it runs. */
function WindowStrip({
  start,
  end,
  format,
  t,
}: {
  start: string;
  end: string;
  format: ReturnType<typeof useFormat>;
  t: T;
}) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const span = Date.parse(end) - Date.parse(start);
  const at =
    today >= start && today <= end && span > 0
      ? ((Date.parse(today) - Date.parse(start)) / span) * 100
      : null;
  return (
    <div className="grid gap-2.5 pt-1">
      <div className="relative h-2 rounded-full bg-foreground/10">
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-primary"
          style={{ width: `${at ?? (today > end ? 100 : 0)}%` }}
        />
        {at != null ? (
          <span
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary rtl:translate-x-1/2"
            style={{ insetInlineStart: `${at}%` }}
          />
        ) : null}
      </div>
      <div className="flex justify-between gap-3">
        <span className="grid">
          <span className="type-eyebrow text-foreground/75">{t("starts")}</span>
          <span className="type-control-strong text-foreground">
            {format.date(start)}
          </span>
        </span>
        <span className="grid text-end">
          <span className="type-eyebrow text-foreground/75">{t("ends")}</span>
          <span className="type-control-strong text-foreground">
            {format.date(end)}
          </span>
        </span>
      </div>
    </div>
  );
}

/** The plan share as one ring with the percentage at its centre. */
function WeightDonut({ value }: { value: number }) {
  const size = 104;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const dash = (clamped / 100) * c;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-foreground/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          className={clamped > 0 ? "stroke-primary" : "stroke-transparent"}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="type-section-title tabular-nums text-foreground">
          {Math.round(value)}%
        </span>
      </div>
    </div>
  );
}
