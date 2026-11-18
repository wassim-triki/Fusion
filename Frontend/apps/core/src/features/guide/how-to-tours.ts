"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Tour } from "@repo/auth";
import { CORE_SPOTS } from "./screen-tours";

/**
 * Core HR's how-tos (B-521): tours of a task across its pages, which Ask Fusion's Show me runs and Learn Fusion lists.
 * Changing someone's manager starts on People, picks up on the person's page once a name is opened, and waits on the
 * change being saved or sent.
 */
export function useHowToTours(): Tour[] {
  const t = useTranslations("frame.tours.howTo.changeManager");
  return useMemo(
    () => [
      {
        id: "core.change-manager",
        finished: t("finished"),
        path: /^\/core\/people(?:\/(?!(?:add|invite|import)(?:\/|$))[^/]+)?\/?$/,
        steps: [
          {
            anchor: CORE_SPOTS.peoplePerson,
            title: t("openTitle"),
            body: t("openBody"),
            wait: t("openWait"),
            leads: true,
          },
          {
            anchor: CORE_SPOTS.personFacts,
            title: t("factsTitle"),
            body: t("factsBody"),
          },
          {
            anchor: CORE_SPOTS.personChange,
            title: t("changeTitle"),
            body: t("changeBody"),
            wait: t("changeWait"),
            did: { title: t("changed") },
          },
        ],
      },
    ],
    [t]
  );
}
