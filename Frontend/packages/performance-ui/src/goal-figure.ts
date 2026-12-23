"use client";

import { useTranslations } from "next-intl";
import type { MeasurementInput, MeasurementMethod } from "@repo/api";
import { formatNumber } from "@repo/ds/lib/numbers";

/** The year's goal colours: each company goal takes one, and the goals under it carry it. */
export const GOAL_HUES = [
  "var(--identity-1)",
  "var(--identity-3)",
  "var(--identity-2)",
  "var(--identity-5)",
  "var(--identity-4)",
];

const num = (value: number | null | undefined) =>
  formatNumber(value ?? 0, { maximumFractionDigits: 2 });

/** A goal's figure and its measure in words: the target large, then what it counts and where it starts. */
export function useGoalFigure(
  measurement: MeasurementInput | null | undefined
) {
  const t = useTranslations("performanceUi.GoalFigure");
  const m = measurement ?? { method: "ManualPercentage" as MeasurementMethod };
  if (m.method === "NumericTarget") {
    const unit = (m.unit ?? "").trim();
    if (m.target == null) return { figure: "—", line: unit, progress: 0 };
    const percent =
      unit.startsWith("%") || unit.toLowerCase().startsWith("percent");
    const rest = percent
      ? unit.replace(/^(%|percent(\s*\(%\))?)\s*/i, "")
      : unit;
    const from = `${num(m.baseline)}${percent ? "%" : ""}`;
    return {
      figure: `${num(m.target)}${percent ? "%" : ""}`,
      line:
        m.baseline == null
          ? rest
          : rest
            ? t("from", { what: rest, from })
            : t("fromOnly", { from }),
      // Apart, for a line drawn from the start to the target.
      from: m.baseline == null ? undefined : from,
      what: rest,
      // How near today is to the target, for goals that go up (more clients) and down (fewer incidents).
      progress:
        m.baseline == null
          ? 0
          : m.target >= m.baseline
            ? m.target
              ? Math.max(0, Math.min(1, m.baseline / m.target))
              : 0
            : m.baseline
              ? Math.max(0, Math.min(1, m.target / m.baseline))
              : 0,
    };
  }
  if (m.method === "WeightedMilestones") {
    const count = m.milestones?.length ?? 0;
    if (count === 0)
      return { figure: "—", line: t("milestones", { count: 2 }), progress: 0 };
    return {
      figure: String(count),
      line: t("milestones", { count }),
      progress: 0,
    };
  }
  return { figure: "100%", line: t("manual"), progress: 0 };
}
