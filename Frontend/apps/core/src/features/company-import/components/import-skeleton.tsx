"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageContainer } from "@repo/ds/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useBreadcrumbLabel } from "@repo/ds/shell";

// Presentation only: the route loading boundary renders this before the import is fetched,
// so the page's step travels in the URL (`?step=`) and the loading shape and crumb follow it.

export type ImportStep = "understood" | "review" | "bring";

const STEP_PARAM: Record<ImportStep, string | null> = { understood: null, review: "review", bring: "done" };

export function importStepFromParam(step: string | null): ImportStep {
  return step === "review" ? "review" : step === "done" ? "bring" : "understood";
}

export function importHref(id: string, step: ImportStep = "understood"): string {
  const param = STEP_PARAM[step];
  return param ? `/import/${id}?step=${param}` : `/import/${id}`;
}

/** The step's crumb: its name, as the loaded page shows it. */
export function useImportCrumb(id: string, step: ImportStep | null) {
  const t = useTranslations("companyImport");
  const label = step === "review" ? t("chart.crumb") : step === "bring" ? t("bring.crumb") : step ? t("understood.crumb") : undefined;
  useBreadcrumbLabel(id, label);
}

/** The route loading boundary's skeleton for `/import/{id}`. */
export function ImportRouteSkeleton() {
  return (
    <Suspense fallback={<ImportSkeleton step="understood" />}>
      <ImportRouteSkeletonForStep />
    </Suspense>
  );
}

function ImportRouteSkeletonForStep() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const step = importStepFromParam(useSearchParams().get("step"));
  useImportCrumb(sessionId, step);
  return <ImportSkeleton step={step} />;
}

function Rows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="flex h-10 items-center gap-6 border-t border-border">
      {[5, 9, 11, 9, 4, 4, 5].map((width, j) => <Skeleton key={j} className="h-3.5" style={{ width: `${width}rem` }} />)}
    </div>
  ));
}

/** The shape of one import step before its data arrives: each step's own frame. */
export function ImportSkeleton({ step }: { step: ImportStep }) {
  const t = useTranslations("companyImport");
  if (step === "bring") {
    return (
      <PageContainer width="wide" className="pb-8">
        <div role="status" aria-label={t("loading")} className="grid min-h-[calc(100dvh-10.5rem)] items-center gap-[2.125rem] lg:grid-cols-[20.625rem_minmax(0,1fr)]">
          <div className="grid gap-[1.375rem]">
            <Skeleton className="h-24 w-72" />
            <div className="grid gap-3.5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-7 w-48" />)}</div>
            <Skeleton className="h-[2.875rem] w-52 rounded-control" />
          </div>
          <Skeleton className="h-[32.5rem] w-full rounded-surface" />
        </div>
      </PageContainer>
    );
  }

  const review = step === "review";
  return (
    <PageContainer width="wide" className="pb-12">
      <div role="status" aria-label={t("loading")}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-5">
          <Skeleton className="h-9 w-72 max-w-full" />
          <div className="flex gap-2">
            {review ? <Skeleton className="h-9 w-32 rounded-control" /> : <><Skeleton className="size-9 rounded-control" /><Skeleton className="size-9 rounded-control" /></>}
            <Skeleton className={review ? "h-11 w-64 rounded-control" : "h-9 w-56 rounded-control"} />
          </div>
        </div>
        <div className="grid gap-5">
          {review ? <Skeleton className="h-36 w-full rounded-surface" /> : null}
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-56 rounded-control" />
            <Skeleton className="h-8 w-56 rounded-control" />
            <Skeleton className="ms-auto h-4 w-72 max-w-full" />
          </div>
          <div className="rounded-surface bg-card px-[1.125rem] pb-3 pt-4">
            <div className="flex h-12 items-center gap-6">{[5, 9, 11, 9, 4, 4, 5].map((width, j) => <Skeleton key={j} className="h-7" style={{ width: `${width}rem` }} />)}</div>
            <Rows count={review ? 6 : 8} />
          </div>
          {review ? null : (
            <div className="rounded-surface bg-card px-[1.375rem] py-1.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex h-[2.875rem] items-center gap-2.5 border-b border-border last:border-b-0">
                  <Skeleton className="h-5 w-44" /><Skeleton className="ms-12 h-4 w-80 max-w-full" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}

/** The drop page loading in its own shape (D-121): the title and the template button over the empty drop zone. */
export function ImportDropSkeleton() {
  return (
    <PageContainer width="wide" className="pb-12" aria-busy>
      <div className="mb-5 flex items-center justify-between gap-4">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-9 w-40 rounded-control" />
      </div>
      <div className="grid min-h-[26rem] place-items-center rounded-surface border-[1.5px] border-dashed border-input bg-section px-10 py-12">
        <div className="grid justify-items-center gap-3">
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="mt-2 h-9 w-36 rounded-control" />
        </div>
      </div>
    </PageContainer>
  );
}
