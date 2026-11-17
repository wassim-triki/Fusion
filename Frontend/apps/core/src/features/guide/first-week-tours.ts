"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Tour } from "@repo/auth";

/** Where the first week's tours point on the person's own profile; the screens carry these as `data-tour`. */
export const FIRST_WEEK_SPOTS = {
  photo: "profile.photo",
  about: "profile.about",
} as const;

/**
 * The first week's tours (B-516): each of the joiner's first-week items on Home opens their profile with
 * `?tour=<id>` and waits on the real thing (a photo saved, a few words saved); Home ticks the item from what it sees.
 */
export function useFirstWeekTours(): Tour[] {
  const t = useTranslations("frame.tours.firstWeek");
  return useMemo(
    () => [
      {
        id: "core.first-week.photo",
        from: t("from"),
        finished: t("photoFinished"),
        path: /^\/core\/profile\/?$/,
        steps: [
          {
            anchor: FIRST_WEEK_SPOTS.photo,
            title: t("photoTitle"),
            body: t("photoBody"),
            wait: t("photoWait"),
            did: { title: t("saved"), note: t("photoNote") },
            round: true,
          },
        ],
      },
      {
        id: "core.first-week.about",
        from: t("from"),
        finished: t("aboutFinished"),
        path: /^\/core\/profile\/?$/,
        steps: [
          {
            anchor: FIRST_WEEK_SPOTS.about,
            title: t("aboutTitle"),
            body: t("aboutBody"),
            wait: t("aboutWait"),
            did: { title: t("saved"), note: t("aboutNote") },
          },
        ],
      },
    ],
    [t]
  );
}
