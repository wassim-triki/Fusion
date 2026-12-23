"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageContainer } from "@repo/ds/shell";
import { Skeleton } from "@/components/ui/skeleton";
import "./import-chart.css";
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
        {/* Bringing in and done share one frame (B-604): the title, the middle, the line at the foot. */}
        <div role="status" aria-label={t("loading")} className="imp-dots grid min-h-[calc(100dvh-10.5rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-surface bg-section px-7 pt-7 pb-6">
          <div className="grid gap-2.5"><Skeleton className="h-10 w-[26rem] max-w-full" /><Skeleton className="h-4 w-64" /></div>
          <div className="flex items-center justify-center gap-10">
            {[9, 13, 7].map((size, i) => <Skeleton key={i} className="rounded-full" style={{ width: `${size}rem`, height: `${size}rem` }} />)}
          </div>
          <div className="h-[2.875rem]" />
        </div>
      </PageContainer>
    );
  }

  if (step === "review") {
    // The chart before it comes in (B-602): the title and its line, then the chart's canvas with its tools, the top
    // card and its leaders, and the questions' dock.
    return (
      <PageContainer width="wide" className="pb-8">
        <div role="status" aria-label={t("loading")}>
          <Head />
          <div className="imp-dots relative h-[calc(100dvh-13.5rem)] min-h-[34rem] overflow-hidden rounded-surface bg-section">
            <div className="absolute start-3.5 top-3.5 flex gap-2">
              <Skeleton className="h-10 w-72 rounded-control" />
              <Skeleton className="h-10 w-80 rounded-control" />
            </div>
            <Skeleton className="absolute end-3.5 top-3.5 h-24 w-[2.125rem] rounded-control" />
            {/* The opening frame, before the camera pulls back: the top person up close, the rail, leaders cut by the edge. */}
            <div className="absolute inset-x-0 top-[calc(17%+2.75rem)] grid justify-items-center">
              <div className="grid w-[17rem] justify-items-center gap-2.5 rounded-surface border border-border bg-card px-2 pt-3 pb-2">
                <Skeleton className="-mt-12 size-20 rounded-full" />
                <Skeleton className="mt-1 h-6 w-44" />
                <Skeleton className="h-3.5 w-28" />
                <div className="flex gap-1.5"><Skeleton className="h-5 w-24 rounded-full" /><Skeleton className="h-5 w-14 rounded-full" /></div>
                <Skeleton className="mt-6 h-11 w-full rounded-control" />
              </div>
            </div>
            <div className="absolute inset-x-0 top-[calc(17%+18.5rem)] h-px bg-border" />
            <div className="absolute inset-x-0 top-[calc(17%+22.5rem)] flex justify-center gap-[21rem]">
              {[0, 1].map((i) => (
                <div key={i} className="grid w-[14.5rem] shrink-0 justify-items-center gap-2 rounded-surface border border-border bg-card px-3 pt-3 pb-12">
                  <Skeleton className="-mt-10 size-16 rounded-full" />
                  <Skeleton className="mt-1 h-5 w-32" />
                  <Skeleton className="h-3.5 w-24" />
                  <div className="flex gap-1.5"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="h-5 w-14 rounded-full" /></div>
                </div>
              ))}
            </div>
            <Skeleton className="absolute bottom-4 start-1/2 h-12 w-[22rem] max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full rtl:translate-x-1/2" />
          </div>
        </div>
      </PageContainer>
    );
  }

  // What Fusion understood (B-603): the title, then the file's table with its tab strip and foot, then how it fits.
  return (
    <PageContainer width="wide" className="pb-12">
      <div role="status" aria-label={t("loading")}>
        <Head />
        <div className="grid gap-5">
          <div className="rounded-surface bg-card px-[1.125rem] pb-1.5 pt-3">
            <div className="mb-1 flex items-center gap-2 border-b border-border pb-3">
              <Skeleton className="size-7 rounded-detail" />
              <Skeleton className="h-4 w-60" />
              <Skeleton className="ms-2 h-[2.125rem] w-28 rounded-control-sm" />
              <Skeleton className="h-[2.125rem] w-24 rounded-control-sm" />
              <Skeleton className="ms-auto h-9 w-28 rounded-control" />
            </div>
            <div className="flex h-12 items-center gap-6">{[9, 9, 9, 10, 8, 6].map((width, j) => <Skeleton key={j} className="h-7" style={{ width: `${width}rem` }} />)}</div>
            <Rows count={8} />
            <div className="flex h-[2.625rem] items-center gap-3 border-t border-border">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-[1.875rem] w-40 rounded-full" />
              <Skeleton className="ms-auto h-3.5 w-52" />
            </div>
          </div>
          {/* What the file becomes: the title, the sentence, then the head over the leaders under them. */}
          <div className="grid gap-7 rounded-surface bg-card px-7 pt-6 pb-7">
            <div className="grid gap-4">
              <Skeleton className="h-6 w-56" />
              <div className="grid gap-3"><Skeleton className="h-8 w-[min(52rem,100%)]" /><Skeleton className="h-8 w-[min(40rem,80%)]" /></div>
            </div>
            <div className="grid justify-items-center gap-12">
              <div className="grid justify-items-center gap-2"><Skeleton className="size-16 rounded-full" /><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
              <div className="grid w-full gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))" }}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="grid justify-items-center gap-2"><Skeleton className="size-11 rounded-full" /><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-20" /><Skeleton className="mt-3 h-3 w-16" /></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

/** A step's title with its actions; the review's has its line of counts under it. */
function Head({ under }: { under?: boolean }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-5">
      <div className="grid gap-2.5">
        <Skeleton className="h-9 w-80 max-w-full" />
        {under ? <Skeleton className="h-4 w-96 max-w-full" /> : null}
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-11 w-32 rounded-control" />
        <Skeleton className="h-11 w-64 rounded-control" />
      </div>
    </div>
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
