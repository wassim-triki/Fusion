"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Tour } from "@repo/auth";
import { SETUP_SPOTS } from "./setup-tours";

/** Where Core HR's screen tours point; the screens carry these as `data-tour` (Settings' come from the DS frame). */
export const CORE_SPOTS = {
  peopleFilters: "people.filters",
  peopleLayout: "people.layout",
  peoplePerson: "people.person",
  peopleAdd: "people.add",
  personFacts: "person.facts",
  personTabs: "person.tabs",
  personActions: "person.actions",
  /** Make a change, which Ask Fusion's how-to waits on (B-521). */
  personChange: "person.change",
  orgLens: "organization.lens",
  teamComingUp: "team.coming-up",
  teamYear: "team.year",
  teamAbout: "team.about",
} as const;

/**
 * Core HR's screen tours (B-518): each main screen's own, offered by Show me around at the sidebar's foot on the
 * person's first visit. A step whose spot this person doesn't have (no Add, no tabs) is left out by the runner.
 */
export function useScreenTours(): Tour[] {
  const typed = useTranslations("frame.tours.screens");
  return useMemo(() => {
    // Keys built from the screen and step names; every one is in frame.json › tours.screens.
    const t = typed as unknown as (key: string) => string;
    const step = (screen: string, key: string, anchor: string) => ({
      anchor,
      title: t(`${screen}.${key}Title`),
      body: t(`${screen}.${key}Body`),
    });
    const tour = (
      screen: string,
      path: RegExp,
      steps: Tour["steps"]
    ): Tour => ({
      id: `core.${screen}`,
      offer: t(`${screen}.name`),
      finished: t(`${screen}.finished`),
      path,
      steps,
    });
    return [
      tour("people", /^\/core\/people\/?$/, [
        step("people", "filters", CORE_SPOTS.peopleFilters),
        step("people", "layout", CORE_SPOTS.peopleLayout),
        step("people", "person", CORE_SPOTS.peoplePerson),
        step("people", "add", CORE_SPOTS.peopleAdd),
      ]),
      tour(
        "person",
        /^\/core\/people\/(?!(?:add|invite|import)(?:\/|$))[^/]+\/?$/,
        [
          step("person", "facts", CORE_SPOTS.personFacts),
          step("person", "tabs", CORE_SPOTS.personTabs),
          step("person", "actions", CORE_SPOTS.personActions),
        ]
      ),
      tour("organization", /^\/core\/organization\/?$/, [
        step("organization", "chart", SETUP_SPOTS.orgChart),
        step("organization", "lens", CORE_SPOTS.orgLens),
        step("organization", "views", SETUP_SPOTS.orgViews),
        step("organization", "add", SETUP_SPOTS.orgAdd),
      ]),
      tour("team", /^\/core\/team\/?$/, [
        step("team", "comingUp", CORE_SPOTS.teamComingUp),
        step("team", "year", CORE_SPOTS.teamYear),
        step("team", "about", CORE_SPOTS.teamAbout),
      ]),
      tour("insights", /^\/core\/insights\/(?:people|performance)\/?$/, [
        step("insights", "people", "insights.people"),
        step("insights", "performance", "insights.performance"),
        step("insights", "reports", "insights.reports"),
        step("insights", "controls", "insights.controls"),
      ]),
      tour("settings", /^\/core\/settings(?:\/.*)?$/, [
        step("settings", "sections", "settings.sections"),
        step("settings", "page", "settings.page"),
        step("settings", "back", "settings.back"),
      ]),
    ];
  }, [typed]);
}
