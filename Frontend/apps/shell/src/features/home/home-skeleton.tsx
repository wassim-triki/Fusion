import { Skeleton } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { useTranslations } from "next-intl";
import { CircleSkeleton } from "./home-band";
import { SetupGuideSkeleton } from "./setup-guide";

/**
 * Home's pending frame in the page's own shape: the band (D-148) and the card under it; for an administrator, the setup guide's (B-337). No tenant data is needed to draw it.
 */
export function HomeSkeleton({ setup = false }: { setup?: boolean }) {
  const t = useTranslations("ds.states");
  if (setup)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]" aria-busy aria-label={t("loadingPage")}>
        <div className="grid gap-2 pt-2.5" aria-hidden="true">
          <Skeleton className="h-10 w-[30rem] max-w-full" />
          <Skeleton className="h-5 w-40 max-w-full" />
        </div>
        <SetupGuideSkeleton />
      </PageContainer>
    );
  return (
    <PageContainer className="max-w-[1150px] space-y-[22px]" aria-busy aria-label={t("loadingPage")}>
      {/* The band: the company and the day, the greeting, its one line and the actions, the year; your people beside it. */}
      <div className="grid gap-10 rounded-surface bg-card px-8 py-8 max-sm:px-4 max-sm:py-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:ps-11" aria-hidden="true">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-detail" />
            <div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-36" /></div>
          </div>
          <div className="my-auto grid gap-3">
            <Skeleton className="h-12 w-[24rem] max-w-full" />
            <Skeleton className="h-8 w-[20rem] max-w-full" />
            <div className="mt-4 flex gap-2"><Skeleton className="h-9 w-28 rounded-control" /><Skeleton className="h-9 w-28 rounded-control" /></div>
          </div>
          <Skeleton className="h-2.5 w-full rounded-full" />
        </div>
        <CircleSkeleton />
      </div>
      {/* Their year: three goals side by side, each its figure, its line and its update. */}
      <div className="grid gap-4 rounded-surface bg-card p-7" aria-hidden="true">
        <Skeleton className="h-6 w-32" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((goal) => (
            <div key={goal} className="flex h-60 flex-col gap-3 rounded-inset bg-inlay p-5 [&_[data-slot=skeleton]]:bg-foreground/10">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="my-auto h-1 w-full" />
              <div className="flex items-center justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-28" /></div>
            </div>
          ))}
        </div>
      </div>
      {/* What needs them: a title, then a person, their matter and its action per row. */}
      <div className="rounded-surface bg-card px-8 py-6" aria-hidden="true">
        <Skeleton className="mb-4 h-6 w-32" />
        {["w-64", "w-48", "w-56", "w-52", "w-60"].map((width) => (
          <div key={width} className="flex items-center gap-4 border-t border-border py-4">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="grid gap-2"><Skeleton className={`h-3.5 ${width}`} /><Skeleton className="h-3 w-32" /></div>
            <Skeleton className="ms-auto h-8 w-28" />
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
