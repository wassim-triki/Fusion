"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SETUP_STEP_TOUR, type Tour } from "@repo/auth";

/** Where the year's setup tour points; the screen carries these as `data-tour`. */
export const YEAR_SETUP_SPOTS = {
  when: "year-setup.when",
  who: "year-setup.who",
  launch: "year-setup.launch",
} as const;

/** The setup guide's last step (B-514): the year's dates, who's in, then launching it for real. */
export function useYearSetupTour(): Tour {
  const t = useTranslations("year.SetupTour");
  return useMemo(
    () => ({
      id: SETUP_STEP_TOUR.performance,
      from: t("from"),
      offer: t("name"),
      finished: t("finished"),
      path: /^\/performance\/year\/setup\/?$/,
      steps: [
        {
          anchor: YEAR_SETUP_SPOTS.when,
          title: t("whenTitle"),
          body: t("whenBody"),
        },
        {
          anchor: YEAR_SETUP_SPOTS.who,
          title: t("whoTitle"),
          body: t("whoBody"),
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
