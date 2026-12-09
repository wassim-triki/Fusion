import { Skeleton } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { useTranslations } from "next-intl";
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
      {/* The band: the company and the day, the greeting, the actions; the corner's people beside it. */}
      <div className="grid gap-10 rounded-surface bg-card px-8 pt-8 pb-7 lg:grid-cols-[minmax(0,1fr)_390px] lg:ps-11" aria-hidden="true">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-detail" />
            <div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-40" /></div>
          </div>
          <div className="grid gap-2.5"><Skeleton className="h-10 w-[26rem] max-w-full" /><Skeleton className="h-10 w-60 max-w-full" /></div>
          <Skeleton className="h-[52px] w-full max-w-[30rem] rounded-inset" />
          <div className="mt-auto flex flex-wrap gap-2">
            {["w-28", "w-24", "w-32"].map((width) => <Skeleton key={width} className={`h-9 ${width} rounded-control`} />)}
          </div>
        </div>
        <div className="grid content-start gap-4 rounded-inset bg-inlay p-[22px]">
          <Skeleton className="h-3.5 w-24" />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="grid flex-1 gap-1.5"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
            </div>
          ))}
        </div>
      </div>
      {/* Needs you: its title over a hairline, then rows edge to edge. */}
      <div className="overflow-hidden rounded-surface bg-card" aria-hidden="true">
        <div className="flex items-baseline gap-2.5 border-b border-border px-6 pt-5 pb-3">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3.5 w-4" />
        </div>
        <ul className="divide-y divide-border">
          {["w-1/2", "w-2/5", "w-3/5"].map((width) => (
            <li key={width} className="flex min-h-[68px] items-center gap-3.5 px-5 py-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="grid flex-1 gap-1.5"><Skeleton className={`h-3.5 ${width}`} /><Skeleton className="h-3 w-1/4" /></div>
              <Skeleton className="h-8 w-20 rounded-control" />
            </li>
          ))}
        </ul>
      </div>
      {/* The week: seven days on a line, a few moments under them. */}
      <div className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5" aria-hidden="true">
        <Skeleton className="h-6 w-24" />
        <div className="relative grid grid-cols-7 pb-1">
          <span className="absolute inset-x-0 top-[34px] h-0.5 rounded-full bg-muted" />
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="grid justify-items-center content-start gap-2">
              <Skeleton className="h-3 w-8" />
              <Skeleton className="relative z-10 size-2.5 rounded-full" />
              {i === 0 || i === 3 ? <Skeleton className="mt-1 size-9 rounded-full" /> : null}
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
