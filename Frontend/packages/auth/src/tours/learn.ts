"use client";

import { useMemo } from "react";
import { visibleFusionModules } from "@repo/api";
import { useGuidance } from "@repo/api/query";
import { useFusionViewer } from "@repo/api/react";
import { useAuth } from "../auth-context";
import { useCorePages, usePerformancePages } from "../module-navigation";
import {
  canManageCoreEmployees,
  canProposeCoreChanges,
  canSeeInsights,
} from "../roles";
import { useViewAs } from "../view-as";
import { TOUR_DIRECTORY, tourHref, type TourEntry } from "./directory";
import { startTour, TOUR_FROM_PARAM, type TourOrigin } from "./tour-model";
import { useTourBoard } from "./tours";

export interface LearnFusion {
  /** The tours of this page. */
  here: TourEntry[];
  /** The others the person can take, by module, in the directory's order; `home` is Around Fusion. */
  home: TourEntry[];
  core: TourEntry[];
  performance: TourEntry[];
  /** Every tour listed, to send to Ask Fusion. */
  all: TourEntry[];
  /** Started or finished, by id. */
  seen: (id: string) => boolean;
  seenCount: number;
  pending: boolean;
}

/**
 * The tours the person can take (B-521): Learn Fusion's list and what Ask Fusion may offer. A tour is listed when its
 * screen is one the person has (hide, don't deny); a tour without a single address only on its own page.
 */
export function useLearnFusion({
  enabled = true,
}: { enabled?: boolean } = {}): LearnFusion {
  const { user } = useAuth();
  const viewing = useViewAs();
  const { viewer } = useFusionViewer();
  const core = useCorePages();
  const performance = usePerformancePages();
  const { here: hereIds } = useTourBoard();
  const { guidance, pending } = useGuidance({
    enabled: enabled && Boolean(user?.tenantId) && !viewing,
  });

  return useMemo(() => {
    const modules = new Set(
      visibleFusionModules(viewer).map((module) => module.key)
    );
    const pages = {
      core: new Set(core.items.map((item) => item.href)),
      performance: new Set(performance.items.map((item) => item.href)),
    };
    const can = (entry: TourEntry) => {
      if (entry.gate === "everyone") return true;
      if (entry.module === "home" || !modules.has(entry.module)) return false;
      switch (entry.gate) {
        case "insights":
          return canSeeInsights(user);
        case "coreSettings":
          return core.settings;
        case "changeManager":
          return canManageCoreEmployees(user) || canProposeCoreChanges(user);
        case "yearSetup":
          return pages.performance.has("/");
        default:
          return entry.page === null
            ? pages.core.has("/people")
            : pages[entry.module].has(entry.page);
      }
    };
    // A tour without a single address can only be taken on its page.
    const all = TOUR_DIRECTORY.filter(
      (entry) =>
        can(entry) && (entry.page !== null || hereIds.includes(entry.id))
    );
    const here = all.filter((entry) => hereIds.includes(entry.id));
    const elsewhere = all.filter((entry) => !hereIds.includes(entry.id));
    const seen = (id: string) => {
      const state = guidance.tours[id]?.state;
      return state === "seen" || state === "finished";
    };
    return {
      here,
      home: elsewhere.filter((entry) => entry.module === "home"),
      core: elsewhere.filter((entry) => entry.module === "core"),
      performance: elsewhere.filter((entry) => entry.module === "performance"),
      all,
      seen,
      seenCount: all.filter((entry) => seen(entry.id)).length,
      pending: pending || core.pending || performance.pending,
    };
  }, [viewer, core, performance, user, hereIds, guidance.tours, pending]);
}

/** Starts a listed tour: here at once, else on its screen (a full load: it may be another app). */
export function takeTour(
  entry: TourEntry,
  here: boolean,
  origin?: TourOrigin
): void {
  if (here) return startTour(entry.id, origin);
  const href = tourHref(entry);
  if (href)
    window.location.assign(
      origin ? `${href}&${TOUR_FROM_PARAM}=${origin}` : href
    );
}
