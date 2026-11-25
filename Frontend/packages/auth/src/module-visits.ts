import { createPlatformApiClient, readViewAs } from "@repo/api";
import { CUSTOMER_MODULES, hasModuleEntitlement, type CustomerModule } from "./customer-workspace-access";
import type { AuthUser } from "./types";

/** The module each micro-frontend serves, by its first path segment. */
const MODULE_BY_SEGMENT: Record<string, CustomerModule> = {
  core: CUSTOMER_MODULES.coreHr,
  performance: CUSTOMER_MODULES.performance,
  learning: CUSTOMER_MODULES.learning,
  recruitment: CUSTOMER_MODULES.recruitment,
  interview: CUSTOMER_MODULES.interview,
};

export function moduleForPath(pathname: string): CustomerModule | null {
  return MODULE_BY_SEGMENT[pathname.split("/")[1] ?? ""] ?? null;
}

/**
 * Tells Identity this person opened a module (B-560), for Platform's weekly module use. Each module is its own app, so
 * this runs once per module opened; Identity counts a person once a week. Never during view-as, and never in the way.
 */
export function reportModuleVisit(user: AuthUser | null, pathname: string): void {
  const module = moduleForPath(pathname);
  if (!module || !hasModuleEntitlement(user, module) || readViewAs()) return;
  createPlatformApiClient()
    .post("/identity/module-visits", { module })
    .catch(() => {
      // Counting use is Platform's concern; a person never sees it fail.
    });
}
