"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { PageSkeleton } from "@repo/ds/shell";
import { SettingsSectionSkeleton } from "@/features/settings/section-skeletons";
import {
  OneOnOnesSkeleton,
  SeriesSkeleton,
} from "@/features/performance/components/one-on-ones/one-on-one-skeletons";
import { CalibrationSkeleton } from "@/features/performance/components/calibration/calibration-skeleton";
import {
  YearSetupSkeleton,
  yearSetupStep,
} from "@/features/performance/components/year/year-setup-skeleton";
import {
  FeedbackPageSkeleton,
  GoalsPageSkeleton,
  goalsShape,
  ReviewPageSkeleton,
  RoundPageSkeleton,
  WorkspaceSkeleton,
  YearPageSkeleton,
} from "./workspace-skeletons";
import { isCycleAddress, isRoundAddress } from "@/lib/performance-routes";

/** Static pending UI only; importing this cannot start a workspace query. */
export function PerformanceRouteSkeleton({ label }: { label?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const path = pathname.replace(/^\/performance(?=\/|$)/, "") || "/";
  let skeleton;
  const settingsSection = /^\/settings\/([^/]+)$/.exec(path)?.[1];
  if (settingsSection) skeleton = <SettingsSectionSkeleton id={settingsSection} />;
  else if (path === "/one-on-ones") skeleton = <OneOnOnesSkeleton />;
  else if (path.startsWith("/one-on-ones/")) skeleton = <SeriesSkeleton />;
  else if (path.startsWith("/feedback")) skeleton = <FeedbackPageSkeleton />;
  else if (path === "/year/setup") skeleton = <YearSetupSkeleton step={yearSetupStep(params.get("step"))} />;
  else if (path === "/reviews") skeleton = <WorkspaceSkeleton />;
  // Only a hand-over to Home, which has its own shape.
  else if (path.startsWith("/reviews/peer-requests/")) skeleton = <PageSkeleton rows={2} />;
  else if (path.endsWith("/calibration")) skeleton = <CalibrationSkeleton />;
  else if (isRoundAddress(path)) skeleton = <RoundPageSkeleton />;
  else if (path.startsWith("/reviews/")) skeleton = <ReviewPageSkeleton />;
  else if (path === "/goals") skeleton = <GoalsPageSkeleton tab={goalsShape(params.get("tab"))} />;
  // A plan or a goal opens over Goals: the team's for a plan, the company's for a goal.
  else if (isCycleAddress(path)) skeleton = <GoalsPageSkeleton tab={path.includes("/plans/") ? "unit" : "company"} />;
  else skeleton = <YearPageSkeleton />;
  return (
    <div aria-busy aria-label={label}>
      {skeleton}
    </div>
  );
}
