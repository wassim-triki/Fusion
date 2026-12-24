import { Suspense } from "react";
import { GoalsPageSkeleton } from "@/shell/workspace-skeletons";
import { GoalsPlace } from "@/features/performance/components/goals/goals-place";

export default function GoalsPage() {
  return (
    <Suspense fallback={<GoalsPageSkeleton tab="you" />}>
      <GoalsPlace />
    </Suspense>
  );
}
