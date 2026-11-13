"use client";

import { useEffect, useState } from "react";
import { useSetupGuide, type SetupGuide, type SetupStepKey } from "@repo/api/query";
import { useAuth } from "./auth-context";
import { canViewTenantAdministration } from "./roles";

/** Where each setup step is done, through the shell (absolute: the foot links from any app). */
export const SETUP_STEP_HREF: Record<SetupStepKey, string> = {
  company: "/core/settings/brand",
  organization: "/core/organization",
  invite: "/core/people?invite=1",
  roles: "/core/settings/roles",
  performance: "/performance/year/setup",
};

const hiddenKey = (tenantId: string, userId: string) => `fusion.guide.hidden.${tenantId}.${userId}`;
const HIDDEN_EVENT = "fusion:setup-hidden";

/**
 * The company's setup (D-09, D-117) for an administrator, until every step is done or they hide it: Home's guide and the
 * sidebar's foot read the same steps and the same hide. The hide is the viewer's own, kept in this browser, and a hide
 * on one tells the other at once.
 */
export function useCompanySetup(): { show: boolean; guide: SetupGuide; hide: () => void } {
  const { user } = useAuth();
  const admin = Boolean(user?.tenantId) && canViewTenantAdministration(user);
  const key = user?.tenantId && user.userId ? hiddenKey(user.tenantId, user.userId) : null;
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!key) return;
    const read = () => {
      try {
        setHidden(window.localStorage.getItem(key) === "1");
      } catch {
        setHidden(false);
      }
    };
    read();
    window.addEventListener(HIDDEN_EVENT, read);
    return () => window.removeEventListener(HIDDEN_EVENT, read);
  }, [key]);
  const guide = useSetupGuide({
    enabled: admin && !hidden,
    selfEmployeeId: user?.employeeId,
    performance: Boolean(user?.moduleEntitlements?.includes("Performance")),
  });
  const hide = () => {
    setHidden(true);
    try {
      if (key) window.localStorage.setItem(key, "1");
    } catch {
      // Storage off: hidden for this visit.
    }
    window.dispatchEvent(new Event(HIDDEN_EVENT));
  };
  return { show: admin && !hidden && (guide.pending || guide.open !== null), guide, hide };
}
