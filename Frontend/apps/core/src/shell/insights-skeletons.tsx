"use client";

import { useTranslations } from "next-intl";
import { Skeleton, cn } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import type { InsightsTab } from "@/features/insights/insights-frame";

/** The tabs while it isn't known which ones this person has. */
export function InsightsTabsSkeleton() {
  return <div className="flex h-9 items-center gap-2">{[92, 124, 96].map((width) => <Skeleton key={width} className="h-9 rounded-full" style={{ width }} />)}</div>;
}

/** Insights: its title and tabs, then the tab that opens. */
export function InsightsPageSkeleton({ tab }: { tab: InsightsTab }) {
  const t = useTranslations("insights");
  return (
    <PageContainer width="wide" className="space-y-5 pb-10">
      <div className="space-y-3 pt-2">
        <h1 className="type-page-title">{t("title")}</h1>
        <InsightsTabsSkeleton />
      </div>
      {tab === "reports" ? <ReportsHomeSkeleton /> : <InsightsYearSkeleton tab={tab} />}
    </PageContainer>
  );
}

/** People and Performance: the headline, its line over the year, four figures, then the first cards. */
export function InsightsYearSkeleton({ tab }: { tab: "people" | "performance" }) {
  return (
    <div aria-busy className="space-y-5">
      <div className="space-y-6 pt-4">
        <div className="space-y-3">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-10 w-[36rem] max-w-full" />
          <Skeleton className="h-10 w-80 max-w-[70%]" />
        </div>
        <div className="flex aspect-[1000/280] flex-col justify-between">
          {[0, 1, 2, 3].map((line) => <span key={line} className="border-t border-border" />)}
          <div className="flex justify-between px-8">{Array.from({ length: 12 }, (_, month) => <Skeleton key={month} className="h-3 w-7" />)}</div>
        </div>
        <div className="grid grid-cols-2 gap-y-5 border-t border-border pt-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((figure) => (
            <div key={figure} className="grid content-start gap-2.5 border-border pe-4 lg:border-e lg:last:border-e-0 lg:[&:not(:first-child)]:ps-6">
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      </div>
      {tab === "performance" ? (
        <div className="grid gap-5 rounded-surface bg-card p-surface">
          <Skeleton className="h-6 w-36" />
          {[0, 1, 2].map((goal) => (
            <div key={goal} className="grid items-center gap-6 border-t border-border pt-5 lg:grid-cols-[190px_minmax(0,1fr)_120px]">
              <div className="flex items-center gap-2.5"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-28" /></div>
              <div className="grid gap-2"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-3.5 w-2/5" /></div>
              <Skeleton className="h-9 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {[0, 1].map((card) => (
            <div key={card} className="grid content-start gap-5 rounded-surface bg-card p-surface">
              <Skeleton className="h-6 w-44" />
              {[72, 56, 44, 32].map((width) => (
                <div key={width} className="flex items-center gap-4"><Skeleton className="h-4 w-28" /><Skeleton className="h-2.5 rounded-full" style={{ width: `${width}%` }} /></div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Reports' five questions, each with its answer and a small chart. */
export function QuestionsSkeleton() {
  const t = useTranslations("reports");
  return (
    <div role="status" aria-label={t("loadingReport")} className="grid gap-[18px] lg:grid-cols-6">
      {[4, 2, 2, 2, 2].map((span, card) => (
        <div key={card} className={cn("flex min-h-[270px] flex-col gap-2.5 rounded-surface bg-card p-surface", span === 4 ? "lg:col-span-4" : "lg:col-span-2")}>
          <Skeleton className="h-5 w-44 max-w-full" />
          <Skeleton className="mt-3 h-10 w-24" />
          <Skeleton className="h-4 w-40 max-w-full" />
          <Skeleton className="mt-auto h-20 w-full" />
        </div>
      ))}
    </div>
  );
}

/** The saved reports' rows. */
export function SavedReportsRows() {
  return (
    <div>
      {[52, 40, 46].map((width) => (
        <div key={width} className="flex h-14 items-center justify-between border-t border-border">
          <Skeleton className="h-4" style={{ width: `${width}%` }} />
          <Skeleton className="h-3.5 w-24" />
        </div>
      ))}
    </div>
  );
}

function ReportsHomeSkeleton() {
  return (
    <div className="space-y-[18px]">
      <QuestionsSkeleton />
      <div className="rounded-surface bg-card px-surface pt-surface pb-5"><Skeleton className="mb-3 h-6 w-32" /><SavedReportsRows /></div>
    </div>
  );
}
