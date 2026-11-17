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
  performance: "/performance/year/setup",
};

/**
 * The company's setup (D-09, D-117) for an administrator, until every step is done or they hide it: Home's guide and the
 * sidebar's foot read the same steps and the same hide. The hide is the person's own, kept with their guidance (B-512), so
 * it holds on every device.
 */
export function useCompanySetup(): { show: boolean; guide: SetupGuide; hide: () => void } {
  const { user } = useAuth();
  const admin = Boolean(user?.tenantId) && canViewTenantAdministration(user);
  const { guidance, pending, update } = useGuidance({ enabled: admin });
  const hidden = !pending && guidance.guideHidden;
  const steps = useSetupGuide({
    enabled: admin && !pending && !hidden,
    selfEmployeeId: user?.employeeId,
    performance: Boolean(user?.moduleEntitlements?.includes("Performance")),
  });
  // Until the hide is read, the guide is still on its way (Home keeps its frame).
  const guide = pending ? { ...steps, pending: true } : steps;
  const hide = () => update((current) => ({ ...current, guideHidden: true }));
  return { show: admin && !hidden && (guide.pending || guide.open !== null), guide, hide };
}
