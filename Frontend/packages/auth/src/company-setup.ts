"use client";

import { useGuidance, useSetupGuide, type SetupGuide, type SetupStepKey } from "@repo/api/query";
import { useAuth } from "./auth-context";
import { canViewTenantAdministration } from "./roles";

/** Where each setup step is done, through the shell (absolute: the foot links from any app). */
export const SETUP_STEP_HREF: Record<SetupStepKey, string> = {
  company: "/core/settings/brand",
  organization: "/core/organization",
  invite: "/core/people/invite",
  roles: "/core/settings/roles",
};

/** The tour each step's screen runs when the guide opens it (B-514). */
export const SETUP_STEP_TOUR: Record<SetupStepKey, string> = {
  company: "core.brand",
  organization: "core.organization-setup",
  invite: "core.invite",
  roles: "core.roles",
};

export const YEAR_SETUP_TOUR = "performance.year-setup";

/** Where the first year is set up: Home offers it while the company has none. */
export const FIRST_YEAR_HREF = "/performance/year/setup";

/** The step's screen with its tour starting on arrival: how the guide hands over. */
export const setupStepTourHref = (step: SetupStepKey) => `${SETUP_STEP_HREF[step]}?tour=${SETUP_STEP_TOUR[step]}`;

/**
 * The company's setup (D-09, D-117) for an administrator, until every step is done or they hide it: Home's guide and the
 * sidebar's foot read the same steps and the same hide. The hide is the person's own, kept with their guidance (B-512), so
 * it holds on every device.
 */
export function useCompanySetup(): {
  show: boolean;
  /** Every step done and the guide not yet closed: the sidebar leads back to Home, where the guide ends (B-756). */
  finished: boolean;
  guide: SetupGuide;
  /** Whether the guide was closed, once the person's guidance is read (undefined until then). */
  hidden: boolean | undefined;
  /** When each step's tour was finished, by step. */
  toursFinished: Partial<Record<SetupStepKey, string>>;
  hide: () => void;
} {
  const { user } = useAuth();
  const admin = Boolean(user?.tenantId) && canViewTenantAdministration(user);
  const { guidance, pending, update } = useGuidance({ enabled: admin });
  const hidden = !pending && guidance.guideHidden;
  const steps = useSetupGuide({
    enabled: admin && !pending && !hidden,
    selfEmployeeId: user?.employeeId,
  });
  // Until the hide is read, the guide is still on its way (Home keeps its frame).
  const guide = pending ? { ...steps, pending: true } : steps;
  const hide = () => update((current) => ({ ...current, guideHidden: true }));
  const toursFinished = Object.fromEntries(
    (Object.keys(SETUP_STEP_TOUR) as SetupStepKey[]).flatMap((step) => {
      const mark = guidance.tours[SETUP_STEP_TOUR[step]];
      return mark?.state === "finished" ? [[step, mark.at]] : [];
    }),
  );
  return {
    show: admin && !hidden && (guide.pending || guide.open !== null),
    finished: admin && !hidden && !guide.pending && guide.open === null,
    guide,
    hidden: pending ? undefined : hidden,
    toursFinished,
    hide,
  };
}
