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
      <div className="grid gap-10 rounded-surface bg-card px-8 pt-8 pb-7 lg:grid-cols-[minmax(0,1fr)_390px] lg:ps-11" aria-hidden="true">
        <div className="grid content-start gap-5">
          <div className="flex items-center gap-3"><Skeleton className="size-9 rounded-detail" /><Skeleton className="h-4 w-40" /></div>
          <Skeleton className="h-11 w-80 max-w-full" />
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full rounded-inset" />)}
        </div>
        <Skeleton className="h-[300px] rounded-inset" />
      </div>
      <div className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5" aria-hidden="true">
        <Skeleton className="h-6 w-40" />
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full rounded-inset" />)}
      </div>
    </PageContainer>
  );
}
