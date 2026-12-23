"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { YEAR_SETUP_TOUR, type Tour } from "@repo/auth";

export const YEAR_SETUP_SPOTS = {
  when: { goals: "year-setup.when.goals", checkIn: "year-setup.when.check-in", reviews: "year-setup.when.reviews" },
  who: {
    chart: "year-setup.who.chart",
    picked: "year-setup.who.picked",
    count: "year-setup.who.count",
    joiners: "year-setup.who.joiners",
  },
  goals: "year-setup.goals",
  launch: "year-setup.launch",
} as const;

export function useYearSetupTour(): Tour {
  const t = useTranslations("year.SetupTour");
  return useMemo(
    () => ({
      id: YEAR_SETUP_TOUR,
      offer: t("name"),
      finished: t("finished"),
      path: /^\/performance\/year\/setup\/?$/,
      followSpots: true,
      dim: false,
      maxSteps: 9,
      steps: [
        { anchor: YEAR_SETUP_SPOTS.when.goals, title: t("goalsPhaseTitle"), body: t("goalsPhaseBody") },
        { anchor: YEAR_SETUP_SPOTS.when.checkIn, title: t("checkInTitle"), body: t("checkInBody") },
        {
          anchor: YEAR_SETUP_SPOTS.when.reviews,
          title: t("reviewsTitle"),
          body: t("reviewsBody"),
          wait: t("whenWait"),
          leads: true,
        },
        { anchor: YEAR_SETUP_SPOTS.who.chart, title: t("whoChartTitle"), body: t("whoChartBody") },
        { anchor: YEAR_SETUP_SPOTS.who.picked, title: t("whoPickedTitle"), body: t("whoPickedBody") },
        { anchor: YEAR_SETUP_SPOTS.who.count, title: t("whoCountTitle"), body: t("whoCountBody") },
        {
          anchor: YEAR_SETUP_SPOTS.who.joiners,
          title: t("whoJoinersTitle"),
          body: t("whoJoinersBody"),
          wait: t("whoWait"),
          leads: true,
        },
        {
          anchor: YEAR_SETUP_SPOTS.goals,
          title: t("goalsTitle"),
          body: t("goalsBody"),
          wait: t("goalsWait"),
          leads: true,
        },
        {
          anchor: YEAR_SETUP_SPOTS.launch,
          title: t("launchTitle"),
          body: t("launchBody"),
          wait: t("launchWait"),
          did: { title: t("launched"), note: t("launchedNote") },
        },
      ],
    }),
    [t]
  );
}
