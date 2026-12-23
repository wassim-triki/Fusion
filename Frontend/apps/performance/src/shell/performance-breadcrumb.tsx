"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePerformancePages } from "@repo/auth";
import { AppBreadcrumb } from "@repo/ds/shell";
import { useSelectedCycleId } from "@/features/performance/api/use-workspace";

// Levels with no page of their own: shown, not linked.
const UNLINKED = new Set(["rounds", "peer-requests", "requests"]);

/**
 * Performance's place in the top bar (D-119): Performance › Reviews › Mariam Gharbi. A record's page registers its
 * name for its id (`useBreadcrumbLabel`); the year a page looks at is never a crumb, and neither is `cycles/{id}`. Calibration
 * hangs straight off the year it is opened from.
 */
export function PerformanceBreadcrumb() {
  const pathname = (usePathname() ?? "").replace(/^\/performance/, "") || "/";
  const pages = usePerformancePages(useSelectedCycleId());
  const t = useTranslations("common.breadcrumb");
  const nav = useTranslations("common.nav");

  const overrides = useMemo(
    () =>
      new Map<string, string>([
        ["year", t("year")],
        ["objectives", t("goals")],
        ["plans", t("goals")],
        ["rounds", t("rounds")],
        ["calibration", t("calibration")],
        ["new", t("new")],
        ["peer-requests", t("peerRequests")],
        ["requests", t("requests")],
        ["settings", nav("settings")],
      ]),
    [t, nav]
  );

  return (
    <AppBreadcrumb
      appName="Performance"
      pathname={pathname}
      navItems={pages.items}
      overrides={overrides}
      unlinked={UNLINKED}
      hidden={(segment, index, all) => segment === "cycles" || all[index - 1] === "cycles" || (all.at(-1) === "calibration" && index < all.length - 1)}
      // The Year page is Performance's front page; a goal or a plan sits under Goals.
      buildHref={(href) => (href === "/year" ? "/" : /^\/cycles\/[^/]+\/(objectives|plans)$/.test(href) ? "/goals" : href)}
    />
  );
}
