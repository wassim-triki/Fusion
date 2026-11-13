"use client";

import { useTranslations } from "next-intl";
import type { PlanObjectiveDto } from "@repo/api";
import { History } from "@repo/ds/icons";

/** "Carried from FY2026 · 66% there" (D-83, B-444): a goal that came along from last year says where it got to. */
export function CarriedFrom({ goal }: { goal: Pick<PlanObjectiveDto, "carriedFrom"> }) {
  const t = useTranslations("goals.Carried");
  if (!goal.carriedFrom) return null;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
      <History aria-hidden className="size-[13px] shrink-0" />
      <span className="truncate">
        {t("from", { year: goal.carriedFrom.cycleName, progress: Math.round(goal.carriedFrom.progress) })}
      </span>
    </span>
  );
}
