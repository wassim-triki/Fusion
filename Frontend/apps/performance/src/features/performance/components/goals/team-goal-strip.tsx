"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@repo/ds/components/ui/button";
import { Plus } from "@repo/ds/icons";
import { PersonInitials } from "@repo/performance-ui";
import { useGoalFigure, type TeamGoal } from "@repo/performance-ui";
import { firstName, fullDay } from "../year/year-words";

/** The team's goal over someone's plan (D-172), with the company goal it sits under and its colour. */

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
  // Read top to bottom (B-749): whose goal it is, the goal, the company goal it serves; the figure beside it with its
  // measure under it, and what of yours sits under it.
  return (
    <section className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-6 rounded-surface bg-card p-surface">
      <button type="button" onClick={() => onOpen(goal.id)} className="grid min-w-24 justify-items-center gap-1 rounded-detail text-center outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="type-moment leading-none tabular-nums" style={{ color: hue }}>{figure}</span>
        <span className="whitespace-nowrap type-meta text-foreground/75">{line}</span>
      </button>
      <div className="grid min-w-0 gap-2">
        <span className="type-label text-primary-ink">{t("teamGoalOf", { name: firstName(goal.ownerName) })}</span>
        <button type="button" onClick={() => onOpen(goal.id)} className="justify-self-start rounded-detail text-start type-section-title text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {goal.title}
        </button>
        {parent ? (
          <span className="flex min-w-0 items-center gap-2 type-control text-foreground/75">
            <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: hue }} />
            <span className="truncate">{t("serves", { goal: parent.title })}</span>
          </span>
        ) : null}
      </div>
      <div className="grid justify-items-end gap-2">
        {total > 0 ? <span className="type-control-strong text-foreground">{t("underIt", { count: under, total })}</span> : null}
        {onStart ? (
          <Button onClick={onStart}>
            <Plus aria-hidden className="size-4" />
            {t("startUnderIt")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
