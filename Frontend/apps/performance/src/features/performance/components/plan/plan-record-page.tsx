"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRecentRecord } from "@repo/api/react";
import { GoalsPageSkeleton } from "@/shell/workspace-skeletons";
import { GoalsPlace } from "../goals/goals-place";
import { usePlanDetail } from "../../api/use-performance";
import { PlanPanel } from "@repo/performance-ui";
import { RequestUpdateAction } from "../update-requests/update-requests";
import { ExceptionalApproval } from "./plan-decision";

/**
 * One plan, addressed by its own Cycle, opened as a wide panel (D-109). Opened from a page in Performance, the
 * address is intercepted and the panel lies over that page, closing back to it; opened directly (Home, a
 * notification) it lies over Goals, the team's tab (D-161). Its owner is sent to Goals, You. What each viewer may do comes from the
 * server's capabilities on the plan.
 */
export function PlanRecordPage({ cycleId, planId }: { cycleId: string; planId: string }) {
  return (
    <>
      <Suspense fallback={<GoalsPageSkeleton tab="unit" />}>
        <GoalsPlace tab="unit" />
      </Suspense>
      <PlanPanelHost cycleId={cycleId} planId={planId} direct />
    </>
  );
}

export function PlanPanelHost({ cycleId, planId, direct = false }: { cycleId: string; planId: string; direct?: boolean }) {
  const t = useTranslations("plan.PlanRecordPage");
  const router = useRouter();
  const plan = usePlanDetail(cycleId, planId).data;
  const own = plan?.isOwner ?? false;
  // Someone else's plan is a record people return to; your own lives in Goals, You.
  useRecentRecord(
    "performance",
    plan && !own
      ? {
          label: plan.employee.name ? t("sPlan", { name: plan.employee.name }) : t("plan"),
          kind: `${plan.cycleName} plan`,
          href: `/performance/cycles/${cycleId}/plans/${planId}`,
        }
      : null,
  );
  useEffect(() => {
    if (own) router.replace(`/goals?tab=you&cycle=${encodeURIComponent(cycleId)}`);
  }, [own, router, cycleId]);
  if (own) return null;
  return (
    <PlanPanel
      key={planId}
      cycleId={cycleId}
      planId={planId}
      onClose={() => (direct ? router.replace("/goals?tab=unit") : router.back())}
      actions={(shown) => {
        const first = shown.employee.name?.split(" ")[0] ?? "";
        if (shown.canApproveExceptionally) return <ExceptionalApproval plan={shown} firstName={first} />;
        if (shown.canRequestUpdate) return <RequestUpdateAction cycleId={cycleId} planId={planId} personName={first} size="default" />;
        return null;
      }}
    />
  );
}
