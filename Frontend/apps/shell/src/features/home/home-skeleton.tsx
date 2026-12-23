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
      <div className="grid gap-10 rounded-surface bg-card px-8 py-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:ps-11" aria-hidden="true">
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
      {/* The cards under it: a title, then tiles three across (the team, the company's moments). */}
      {[6, 3].map((tiles) => (
        <div key={tiles} className="grid gap-5 rounded-surface bg-card p-8" aria-hidden="true">
          <Skeleton className="h-6 w-32" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: tiles }, (_, i) => (
              <div key={i} className={`grid content-start gap-3 rounded-inset bg-inlay p-5 ${tiles === 3 ? "h-[68px] py-3" : "h-36"}`}>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-full bg-card" />
                  <div className="grid flex-1 gap-1.5"><Skeleton className="h-3.5 w-2/3 bg-card" /><Skeleton className="h-3 w-1/2 bg-card" /></div>
                </div>
                {tiles === 6 ? <Skeleton className="h-3.5 w-11/12 bg-card" /> : null}
              </div>
            ))}
          </div>
        </div>
      ))}
    </PageContainer>
  );
}
