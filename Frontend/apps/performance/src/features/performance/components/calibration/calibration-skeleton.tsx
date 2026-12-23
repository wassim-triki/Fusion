import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PageContainer } from "@repo/ds/shell";

/** Calibration before its data: the title, the queue, the question and its two sides, where they will be. */
export function CalibrationSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="grid max-w-[1180px] gap-5">
        <Skeleton className="mt-2 h-10 w-48" />
        <div className="grid gap-5 rounded-surface bg-card p-surface">
          <Skeleton className="h-6 w-44" />
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[84px] rounded-control" />)}</div>
        </div>
        <div className="grid gap-6 rounded-surface bg-card p-surface">
          <div className="flex items-center gap-5"><Skeleton className="size-14 rounded-full" /><Skeleton className="h-8 w-72" /></div>
          <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-96 rounded-inset" /><Skeleton className="h-96 rounded-inset" /></div>
        </div>
      </div>
    </PageContainer>
  );
}
