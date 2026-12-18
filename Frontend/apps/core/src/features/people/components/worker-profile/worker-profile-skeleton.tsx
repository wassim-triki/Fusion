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

      <section className="rounded-surface bg-card px-6 pt-6 sm:px-8 sm:pt-7">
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
        <div className="mt-6 -mx-6 flex gap-2 border-t border-border px-6 py-3 sm:-mx-8 sm:px-8">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </section>

      {/* The Overview (B-627): one main column of cards, an unframed rail of people and dates beside it. */}
      <div className="mt-4.5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid gap-5">
          <div className="grid gap-4 rounded-surface bg-card p-surface">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-16 rounded-inset" />
          </div>
          {/* Where they sit (B-632): the chart's stage, a lead card over a row of two. */}
          <div className="grid gap-4 rounded-surface bg-card p-surface">
            <Skeleton className="h-5 w-36" />
            <div className="grid justify-items-center gap-4 rounded-inset bg-section p-5">
              <Skeleton className="h-20 w-48 rounded-surface" />
              <div className="grid w-full max-w-md grid-cols-2 gap-3"><Skeleton className="h-12 rounded-surface" /><Skeleton className="h-12 rounded-surface" /></div>
            </div>
          </div>
          <div className="grid gap-4 rounded-surface bg-card p-surface">
            <Skeleton className="h-5 w-36" />
            {[0, 1].map((row) => (
              <div key={row} className="flex items-center gap-3.5">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 rounded-surface bg-card p-surface">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <div className="grid gap-5 pt-1">
          <div className="grid gap-2"><Skeleton className="h-3 w-20" /><div className="flex items-center gap-3"><Skeleton className="size-10 rounded-full" /><Skeleton className="h-4 w-32" /></div></div>
          <div className="grid gap-2.5 border-t border-border pt-5">
            <Skeleton className="h-3 w-28" />
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-3"><Skeleton className="size-8 rounded-full" /><div className="grid flex-1 gap-1.5"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-24" /></div></div>
            ))}
          </div>
          <div className="flex items-center gap-3 border-t border-border pt-5"><Skeleton className="h-12 w-10 rounded-control" /><div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-36" /></div></div>
        </div>
      </div>
    </PageContainer>
  );
}
