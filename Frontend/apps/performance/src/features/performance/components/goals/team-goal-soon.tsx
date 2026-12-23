"use client";

import { useLocale, useTranslations } from "next-intl";
import { PersonInitials } from "@repo/performance-ui";
import { firstName, fullDay } from "../year/year-words";

/** Before the team's goal lands (D-172): who writes it and by when; the plan is written anyway (D-157). */
export function TeamGoalSoon({ lead, dueOn }: {
  /** Who writes the team's goal: the plan's reviewer. */
  lead: { name: string; id: string | null } | null;
  dueOn: string | null;
}) {
  const t = useTranslations("goals.You");
  const locale = useLocale();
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
