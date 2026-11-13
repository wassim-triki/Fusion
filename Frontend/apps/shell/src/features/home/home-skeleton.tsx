import { Skeleton } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { useTranslations } from "next-intl";
import { SetupGuideSkeleton } from "./setup-guide";

/**
 * Home's pending frame in the page's own shape (B-378): the greeting with its actions, Needs you's rows, and the side
 * column's This week and Your year; for an administrator, the setup guide's (B-337). No tenant data is needed to draw it.
 */
export function HomeSkeleton({ setup = false }: { setup?: boolean }) {
  const t = useTranslations("ds.states");
  if (setup)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]" aria-busy aria-label={t("loadingPage")}>
        <div className="grid gap-2 pt-2.5" aria-hidden="true">
          <Skeleton className="h-10 w-80 max-w-full" />
          <Skeleton className="h-5 w-64 max-w-full" />
        </div>
        <SetupGuideSkeleton />
      </PageContainer>
    );
  return (
    <PageContainer className="max-w-[1150px] space-y-[22px]" aria-busy aria-label={t("loadingPage")}>
      <div className="flex flex-wrap items-end gap-5 pt-2.5" aria-hidden="true">
        <div className="grid gap-2">
          <Skeleton className="h-10 w-80 max-w-full" />
          <Skeleton className="h-5 w-64 max-w-full" />
        </div>
        <div className="ms-auto flex gap-2">
          <Skeleton className="h-9 w-32 rounded-control" />
          <Skeleton className="h-9 w-28 rounded-control" />
        </div>
      </div>
      <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1fr)_340px]" aria-hidden="true">
        <div className="overflow-hidden rounded-surface bg-card">
          <div className="border-b border-border px-6 pt-5 pb-3"><Skeleton className="h-6 w-40" /></div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex gap-3.5 border-b border-border px-6 py-4 last:border-b-0">
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <div className="grid flex-1 gap-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
            </div>
          ))}
        </div>
        <div className="grid gap-[22px]">
          <div className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5">
            <Skeleton className="h-6 w-28" />
            {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10 w-full rounded-inset" />)}
          </div>
          <div className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5">
            <Skeleton className="h-6 w-28" />
            {Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-14 w-full rounded-inset" />)}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
