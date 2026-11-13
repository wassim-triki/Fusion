"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRecentRecord } from "@repo/api/react";
import TeamPerformancePage from "@/app/(pages)/team/page";
import { usePlanDetail } from "../../api/use-performance";
import { PlanPanel } from "./plan-panel";

/**
 * One plan, addressed by its own Cycle, opened as a wide panel (D-109). Opened from a page in Performance, the
 * address is intercepted and the panel lies over that page, closing back to it; opened directly (Home, a
 * notification) it lies over Team. Its owner is sent to Goals, You. What each viewer may do comes from the
 * server's capabilities on the plan.
 */
export function PlanRecordPage({ cycleId, planId }: { cycleId: string; planId: string }) {
  return (
    <>
      <TeamPerformancePage />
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
  return <PlanPanel key={planId} cycleId={cycleId} planId={planId} onClose={() => (direct ? router.replace("/team") : router.back())} />;
}
