import { PlanPanelHost } from "@/features/performance/components/plan/plan-record-page";

/** A plan opened from a page in Performance: the wide panel over that page (D-109). */
export default async function PlanSheet({ params }: { params: Promise<{ cycleId: string; planId: string }> }) {
  const { cycleId, planId } = await params;
  return <PlanPanelHost cycleId={cycleId} planId={planId} />;
}
