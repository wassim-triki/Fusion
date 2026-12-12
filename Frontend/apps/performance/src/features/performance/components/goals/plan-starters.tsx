"use client";

import { useTranslations } from "next-intl";
import type { PlanStarterDto } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowUp, Plus, Sparkles } from "@repo/ds/icons";
import { useApis } from "../../api/use-performance";
import { useWorkspaceContext } from "../../api/use-workspace";

/**
 * Goals to start an empty plan from (D-59), suggested once from the person's job and the goals they may support. Read
 * while the plan is empty and kept for the session, so the rest stay as goals are added one by one. AI never shows an
 * error (D-26): no answer, no section.
 */
export function usePlanStarters(cycleId: string, empty: boolean) {
  const { performance } = useApis();
  const context = useWorkspaceContext();
  const available = context.data?.capabilities.aiGoalSuggestions === true;
  // Outside Performance's own keys: saving a goal refreshes those, and must not ask the model again.
  return useApiQuery(["plan-starters", cycleId], (signal) => performance.planStarters(cycleId, signal), {
    enabled: available && empty,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function PlanStarters({ starters, taken, onAdd }: {
  starters: PlanStarterDto[];
  /** Titles already in the plan. */
  taken: string[];
  onAdd: (starter: PlanStarterDto) => void;
}) {
  const t = useTranslations("goals.Starters");
  const have = new Set(taken.map((title) => title.trim().toLowerCase()));
  const left = starters.filter((starter) => !have.has(starter.title.trim().toLowerCase()));
  if (left.length === 0) return null;
  return (
    <section className="grid gap-1 rounded-surface bg-card px-6 py-[22px]">
      <div className="flex items-center gap-2 pb-1">
        <Sparkles aria-hidden className="size-4 text-primary-ink" />
        <h2 className="type-section-title text-foreground">{t("title")}</h2>
        <span className="ms-auto type-body text-muted-foreground">{t("from")}</span>
      </div>
      <ul className="grid divide-y divide-border">
        {left.map((starter) => (
          <li key={starter.title} className="flex items-center gap-4 py-3">
            <div className="grid min-w-0 gap-0.5">
              <span className="type-narrative truncate text-foreground">{starter.title}</span>
              {starter.parentTitle ? (
                <span className="flex min-w-0 items-center gap-1.5 type-control text-muted-foreground">
                  <ArrowUp aria-hidden className="size-3.5 shrink-0" />
                  <span className="truncate">{starter.parentTitle}</span>
                </span>
              ) : null}
            </div>
            <Button variant="outline" size="sm" className="ms-auto shrink-0" title={t("addTitle")} onClick={() => onAdd(starter)}>
              <Plus aria-hidden className="size-3.5" />
              {t("add")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
