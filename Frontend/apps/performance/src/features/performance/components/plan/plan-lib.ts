import type { EmployeePlanDto, PlanDecisionDto, PlanReadinessDto } from "@repo/api";
import { english, type Say } from "@/i18n/say";

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

/**
 * Weight/allocation percent — an authored figure that lives in whole percents, so it renders exactly
 * (60 → "60") and only ever carries decimals if data upstream does (33.33 → "33.33").
 */
export function pct(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * One submission condition, derived from the plan's real readiness facts — never a hard-coded list.
 * `passed` mirrors the server's own submission gate so the checks card and the Submit button always
 * agree; `detail` carries the actionable statement shown when the condition fails.
 */
export interface PlanCheck {
  id: string;
  label: string;
  passed: boolean;
  detail?: string;
}

/** Submission conditions follow the cycle's captured policy; Optional has no alignment check. */
export function planChecks(readiness: PlanReadinessDto, say: Say = english("plan.checks")): PlanCheck[] {
  const hasObjectives = readiness.objectiveCount > 0;
  const remaining = readiness.weightRemaining;
  const checks: PlanCheck[] = [
    {
      id: "objective",
      label: say("objective.label"),
      passed: hasObjectives,
      detail: say("objective.detail"),
    },
    {
      id: "weight-assigned",
      label: say("weightAssigned.label"),
      passed: hasObjectives && readiness.everyObjectiveHasWeight,
      detail: say("weightAssigned.detail"),
    },
    {
      id: "weight-total",
      label: say("weightTotal.label"),
      passed: hasObjectives && readiness.weightTotal === 100,
      detail:
        remaining > 0
          ? say("weightTotal.remaining", { remaining: pct(remaining) })
          : remaining < 0
            ? say("weightTotal.over", { over: pct(-remaining) })
            : say("weightTotal.label"),
    },
  ];
  if (readiness.openChangeRequests > 0) {
    checks.push({
      id: "change-requests",
      label: "Every change request is addressed",
      passed: false,
      detail:
        readiness.openChangeRequests === 1
          ? "Address 1 change request"
          : `Address ${readiness.openChangeRequests} change requests`,
    });
  }
  if (readiness.alignmentPolicy !== "Optional") {
    const every = readiness.alignmentPolicy === "EveryObjectiveConnected";
    checks.push({
      id: "direction",
      label: every ? "Every objective supports strategic direction" : "At least one objective supports strategic direction",
      passed: hasObjectives && (every ? readiness.everyObjectiveConnectsToStrategicDirection : readiness.connectsToStrategicDirection),
      detail: every ? "Align every objective to strategic direction" : "Align at least one objective to strategic direction",
    });
  }
  return checks;
}

/** The latest return while the plan is back in Draft because of it. */
export function activeReturn(plan: EmployeePlanDto | null): PlanDecisionDto | null {
  if (!plan || plan.state !== "Draft") return null;
  const last = plan.history.at(-1);
  return last?.kind === "Returned" ? last : null;
}

/** The latest return of all, which a resubmitted plan answers. */
export function latestReturn(plan: EmployeePlanDto | null): PlanDecisionDto | null {
  return [...(plan?.history ?? [])].reverse().find((h) => h.kind === "Returned") ?? null;
}
