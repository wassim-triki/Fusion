"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Tour } from "@repo/auth";

/** Where Performance's screen tours point; the screens carry these as `data-tour`. */
export const PERFORMANCE_SPOTS = {
  oneOnOnesNext: "one-on-ones.next",
  oneOnOnesTeam: "one-on-ones.team",
  oneOnOnesActions: "one-on-ones.actions",
  oneOnOnesCalendar: "one-on-ones.calendar",
  feedbackPraise: "feedback.praise",
  feedbackAsked: "feedback.asked",
  feedbackYours: "feedback.yours",
  feedbackGive: "feedback.give",
  reviewsLead: "reviews.lead",
  reviewsTeam: "reviews.team",
  reviewsRounds: "reviews.rounds",
  teamTree: "team.tree",
  teamPeople: "team.people",
  yearStops: "year.stops",
  yearSetUp: "year.set-up",
} as const;

/** The empty Year page's tour, started by its Show me how; Set up the year carries it on to the year's setup tour. */
export const YEAR_TOUR = "performance.year";

/**
 * Performance's screen tours (B-518): each main screen's own, offered by Show me around at the sidebar's foot on the
 * person's first visit (Goals' and the year setup's live beside their screens). A step whose spot this person doesn't
 * have (no team, no rounds) is left out by the runner.
 */
export function useScreenTours(): Tour[] {
  const typed = useTranslations("common.Tours");
  return useMemo(() => {
    // Keys built from the screen and step names; every one is in common.json › Tours.
    const t = typed as unknown as (key: string) => string;
    const step = (screen: string, key: string, anchor: string) => ({
      anchor,
      title: t(`${screen}.${key}Title`),
      body: t(`${screen}.${key}Body`),
    });
    const tour = (
      screen: string,
      path: RegExp,
      steps: Tour["steps"],
      id = screen
    ): Tour => ({
      id: `performance.${id}`,
      offer: t(`${screen}.name`),
      finished: t(`${screen}.finished`),
      path,
      steps,
    });
    return [
      tour(
        "oneOnOnes",
        /^\/performance\/one-on-ones\/?$/,
        [
          step("oneOnOnes", "next", PERFORMANCE_SPOTS.oneOnOnesNext),
          step("oneOnOnes", "team", PERFORMANCE_SPOTS.oneOnOnesTeam),
          step("oneOnOnes", "actions", PERFORMANCE_SPOTS.oneOnOnesActions),
          step("oneOnOnes", "calendar", PERFORMANCE_SPOTS.oneOnOnesCalendar),
        ],
        "one-on-ones"
      ),
      tour("feedback", /^\/performance\/feedback\/?$/, [
        step("feedback", "praise", PERFORMANCE_SPOTS.feedbackPraise),
        step("feedback", "asked", PERFORMANCE_SPOTS.feedbackAsked),
        step("feedback", "yours", PERFORMANCE_SPOTS.feedbackYours),
        step("feedback", "give", PERFORMANCE_SPOTS.feedbackGive),
      ]),
      tour("reviews", /^\/performance\/reviews\/?$/, [
        step("reviews", "lead", PERFORMANCE_SPOTS.reviewsLead),
        step("reviews", "team", PERFORMANCE_SPOTS.reviewsTeam),
        step("reviews", "rounds", PERFORMANCE_SPOTS.reviewsRounds),
      ]),
      tour("team", /^\/performance\/team\/?$/, [
        step("team", "tree", PERFORMANCE_SPOTS.teamTree),
        step("team", "people", PERFORMANCE_SPOTS.teamPeople),
      ]),
      {
        id: YEAR_TOUR,
        finished: t("year.finished"),
        path: /^\/performance\/?$/,
        steps: [
          step("year", "stops", PERFORMANCE_SPOTS.yearStops),
          {
            ...step("year", "setUp", PERFORMANCE_SPOTS.yearSetUp),
            wait: t("year.setUpWait"),
          },
        ],
      },
    ];
  }, [typed]);
}
