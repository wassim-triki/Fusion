"use client";

import { usePathname } from "next/navigation";
import { PageContainer, PageSkeleton } from "@repo/ds/shell";
import { HomeSkeleton } from "@/features/home/home-page";
import { RecordSkeleton } from "@/features/tenants/record/record-skeleton";

export function PlatformRouteSkeleton({ label }: { label?: string }) {
  const path = usePathname().replace(/^\/platform(?=\/|$)/, "") || "/";
  const skeleton =
    path === "/" ? (
      <HomeSkeleton />
    ) : /^\/tenants\/[^/]+(?:\/|$)/.test(path) && path !== "/tenants/new" ? (
      <PageContainer>
        <RecordSkeleton />
      </PageContainer>
    ) : (
      <PageSkeleton rows={3} />
    );
  return (
    <div aria-busy aria-label={label}>
      {skeleton}
    </div>
  );
}
