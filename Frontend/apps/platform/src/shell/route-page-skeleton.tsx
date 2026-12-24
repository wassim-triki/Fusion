"use client";

import { usePathname } from "next/navigation";
import { PageSkeleton } from "@repo/ds/shell";
import { ActivitySkeleton } from "@/features/home/activity-page";
import { HomeSkeleton } from "@/features/home/home-page";
import { CompanySkeleton } from "@/features/company/company-page";
import { OpenSkeleton } from "@/features/open/open-page";

export function PlatformRouteSkeleton({ label }: { label?: string }) {
  const path = usePathname().replace(/^\/platform(?=\/|$)/, "") || "/";
  const skeleton =
    path === "/" ? (
      <HomeSkeleton />
    ) : /^\/companies\/[^/]+$/.test(path) ? (
      <CompanySkeleton />
    ) : path === "/open" ? (
      <OpenSkeleton />
    ) : path === "/activity" ? (
      <ActivitySkeleton />
    ) : (
      <PageSkeleton rows={3} />
    );
  return (
    <div aria-busy aria-label={label}>
      {skeleton}
    </div>
  );
}
