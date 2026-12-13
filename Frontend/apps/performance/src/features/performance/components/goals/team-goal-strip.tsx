"use client";

import { useLocale, useTranslations } from "next-intl";
import type { AlignmentMapNodeDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Plus } from "@repo/ds/icons";
import { PersonInitials } from "@repo/performance-ui";
import { GOAL_HUES, useGoalFigure } from "../year/year-goals";
import { firstName, fullDay } from "../year/year-words";

/** The team's goal over someone's plan (D-172), with the company goal it sits under and its colour. */
export interface TeamGoal {
  goal: AlignmentMapNodeDto;
  parent: AlignmentMapNodeDto | null;
  hue: string;
}

/** A team's goal from the map: the unit's first, under its company goal, coloured like that company goal. */
export function teamGoalOf(nodes: AlignmentMapNodeDto[], unitId: string | null): TeamGoal | null {
  if (!unitId) return null;
  const goal = nodes.find((node) => node.kind === "OrgUnit" && node.orgUnitId === unitId);
  if (!goal) return null;
  const companies = nodes.filter((node) => node.kind === "Company");
  const parent = goal.parentId ? companies.find((node) => node.id === goal.parentId) ?? null : null;
  const index = parent ? companies.indexOf(parent) : 0;
  return { goal, parent, hue: GOAL_HUES[index % GOAL_HUES.length]! };
}

/**
 * Goals, You (D-172): the team's goal above the plan, its figure large in its colour, who wrote it and the company goal
 * it sits under, how many of your goals are under it and a way to start one there. Before it lands, one line says who
 * writes it and by when; the plan is written anyway (D-157).
 */
export function TeamGoalStrip({ team, lead, dueOn, under, total, onOpen, onStart }: {
  team: TeamGoal | null;
  /** Who writes the team's goal: the plan's reviewer. */
  lead: { name: string; id: string | null } | null;
  dueOn: string | null;
  under: number;
  total: number;
  onOpen: (objectiveId: string) => void;
  onStart?: () => void;
}) {
  const t = useTranslations("goals.You");
  const locale = useLocale();
  const { figure, line } = useGoalFigure(team?.goal.measurement ?? null);
  if (!team) {
    if (!lead) return null;
    return (
      <section className="flex items-center gap-3.5 rounded-surface bg-card px-6 py-[18px]">
        <PersonInitials name={lead.name} id={lead.id} size="md" />
        <span className="type-narrative grow text-foreground">
          {dueOn ? t("teamGoalBy", { name: firstName(lead.name), day: fullDay(dueOn, locale) }) : t("teamGoalSoon", { name: firstName(lead.name) })}
        </span>
      </section>
    );
  }
  const { goal, parent, hue } = team;
  return (
    <section className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[22px] rounded-surface bg-card px-6 py-5">
      <button type="button" onClick={() => onOpen(goal.id)} className="rounded-detail type-moment leading-none tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring" style={{ color: hue }}>
        {figure}
      </button>
      <div className="grid min-w-0 gap-1">
        <span className="type-control-strong text-foreground">{t("teamGoalLine", { line })}</span>
        <button type="button" onClick={() => onOpen(goal.id)} className="justify-self-start rounded-detail text-start type-subsection-title text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {goal.title}
        </button>
        <span className="flex min-w-0 flex-wrap items-center gap-2 type-control-strong text-foreground">
          <PersonInitials name={goal.ownerName} id={goal.ownerEmployeeId} size="xs" />
          {goal.ownerName}
          {parent ? (
            <>
              <span className="font-medium text-muted-foreground">{t("under")}</span>
              <PersonInitials name={parent.ownerName} id={parent.ownerEmployeeId} size="xs" />
              <span className="truncate">{parent.title}</span>
            </>
          ) : null}
        </span>
      </div>
      <div className="grid justify-items-end gap-2">
        {total > 0 ? <span className="type-control-strong text-foreground">{t("underIt", { count: under, total })}</span> : null}
        {onStart ? (
          <Button variant="secondary" className="bg-inlay" onClick={onStart}>
            <Plus aria-hidden className="size-4" />
            {t("startUnderIt")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
