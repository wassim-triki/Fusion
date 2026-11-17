"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Tour } from "@repo/auth";

/** Where the Goals tour's steps point; the screens carry these as `data-tour`. */
export const GOALS_SPOTS = {
  plan: "goals.plan",
  lanes: "goals.lanes",
  team: "goals.team",
  update: "goals.update-progress",
} as const;

/**
 * The Goals tour (B-512, B-090's proof): your plan, each goal over the year, then the real thing, updating progress.
 * A manager gets their team's plans before it; whoever has no team never sees that step, as its spot isn't there.
 */
export function useGoalsTour(): Tour {
  const t = useTranslations("goals.Tour");
  return useMemo(
    () => ({
      id: "performance.goals",
      offer: t("name"),
      finished: t("finished"),
      path: /^\/performance\/goals\/?$/,
      steps: [
        {
          anchor: GOALS_SPOTS.plan,
          title: t("planTitle"),
          body: t("planBody"),
        },
        {
          anchor: GOALS_SPOTS.lanes,
          title: t("lanesTitle"),
          body: t("lanesBody"),
        },
        {
          anchor: GOALS_SPOTS.team,
          title: t("teamTitle"),
          body: t("teamBody"),
        },
        {
          anchor: GOALS_SPOTS.update,
          title: t("updateTitle"),
          body: t("updateBody"),
          wait: t("updateWait"),
          did: { title: t("saved"), note: t("savedNote") },
        },
      ],
    }),
    [t]
  );
}
