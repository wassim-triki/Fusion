import { Skeleton } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";

/**
 * Loading skeleton for the worker profile. Mirrors `WorkerProfile`'s geometry (the band with the photo, name, facts
 * and tabs, then the grid of stories) so the page resolves in place.
 */
export function WorkerProfileSkeleton({ showBackLink = false }: { showBackLink?: boolean } = {}) {
  return (
    <PageContainer width="wide" className="max-w-6xl pb-16" aria-busy>
      {showBackLink ? <Skeleton className="mb-4 h-5 w-20" /> : null}

      <section className="rounded-surface bg-section px-6 pt-6 sm:px-8 sm:pt-7">
        <div className="flex items-center gap-6">
          <Skeleton className="size-24 shrink-0 rounded-full sm:size-28" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className="h-8 w-64 max-w-full" />
            <Skeleton className="h-4 w-56 max-w-full" />
            <div className="flex gap-6 pt-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>
        </div>
        <div className="mt-6 flex gap-2 pb-5">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Skeleton className="h-40 rounded-surface" />
        <Skeleton className="h-40 rounded-surface" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Skeleton className="h-48 rounded-surface" />
        <Skeleton className="h-48 rounded-surface" />
      </div>
    </PageContainer>
  );
}
