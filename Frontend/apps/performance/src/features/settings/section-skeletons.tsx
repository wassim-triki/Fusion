"use client";

import { Fragment } from "react";
import { SettingsPage } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { usePerformanceSettingsLabel } from "./performance-settings";

/*
 * Each Performance settings section loads in one shape and width (D-121, as Core HR's B-644): the route's loading
 * boundary, the host waiting for the server's section list and the section waiting for its values all draw the same
 * page, so a reload never steps from a generic skeleton to the section's own.
 */

/** Rating scale: the opening line, five levels, the two panels under them. */
function RatingScaleSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-10">
      <div className="flex flex-col">
        <Skeleton className="mb-5 h-7 w-[30rem] max-w-full" />
        <div className="-mx-5 flex flex-col gap-1">
          {[44, 36, 32, 30, 40].map((width) => (
            <div key={width} className="flex items-center gap-5 px-5 py-3.5">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <span className="flex flex-1 flex-col gap-2.5">
                <Skeleton className="h-7" style={{ width: `${width / 2}%` }} />
                <Skeleton className="h-3.5" style={{ width: `${width}%` }} />
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-36 rounded-surface" />
        <Skeleton className="h-36 rounded-surface" />
      </div>
    </div>
  );
}

/** Competencies: one family's matrix in its card, the family tabs, four level columns, three competency rows. */
function CompetenciesSkeleton() {
  const columns = "minmax(140px, 170px) repeat(4, minmax(160px, 1fr))";
  return (
    <section
      aria-busy
      className="flex flex-col gap-5 rounded-surface bg-card p-[26px]"
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="ms-auto h-8 w-36 rounded-control" />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[24, 20, 22, 36, 28, 30, 34, 32, 36, 32].map((width, index) => (
          <Skeleton
            key={index}
            className="h-8 rounded-full"
            style={{ width: `${width * 4}px` }}
          />
        ))}
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: columns }}>
        <span />
        {[0, 1, 2, 3].map((column) => (
          <span key={column} className="grid gap-2 px-1 pb-1">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-20" />
          </span>
        ))}
        {[0, 1, 2].map((row) => (
          <Fragment key={row}>
            <span className="flex items-center gap-2.5 pt-3 self-start">
              <Skeleton className="size-2.5 rounded-[4px]" />
              <Skeleton className="h-5 w-28" />
            </span>
            {[0, 1, 2, 3].map((column) => (
              <Skeleton key={column} className="h-[86px] rounded-inset" />
            ))}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

/** A Reviews card: its serif title, then its body. */
function ReviewsCardSkeleton({ title, children }: { title: number; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-surface bg-card px-5 pb-5 pt-6">
      <Skeleton className="h-6" style={{ width: `${title}rem` }} />
      {children}
    </div>
  );
}

/** Reviews: the three part tiles and four deadline tiles, the nine-box, then a card of questions. */
function ReviewsSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <ReviewsCardSkeleton title={11}>
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((tile) => <Skeleton key={tile} className="h-16 rounded-inset" />)}
        </div>
        <Skeleton className="mt-4 h-6 w-28" />
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((tile) => <Skeleton key={tile} className="h-[84px] rounded-inset" />)}
        </div>
      </ReviewsCardSkeleton>
      <ReviewsCardSkeleton title={12}>
        <div className="ms-8 grid grid-cols-6 gap-1.5">
          {Array.from({ length: 9 }, (_, cell) => (
            <Skeleton key={cell} className="col-span-2 h-10 rounded-inset" />
          ))}
        </div>
        <div className="ms-8 grid grid-cols-6 gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((level) => <Skeleton key={level} className="mx-auto size-7 rounded-full" />)}
        </div>
      </ReviewsCardSkeleton>
      <ReviewsCardSkeleton title={10}>
        {[60, 40, 52].map((width) => (
          <div key={width} className="flex items-center gap-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-4" style={{ width: `${width}%` }} />
          </div>
        ))}
      </ReviewsCardSkeleton>
    </div>
  );
}

/** Planning: the two plan tiles, three alignment cards, then three measure cards. */
function PlanningSkeleton() {
  const cards = <div className="grid grid-cols-3 gap-2.5">{[0, 1, 2].map((card) => <Skeleton key={card} className="h-[52px] rounded-control" />)}</div>;
  return (
    <div aria-busy className="flex flex-col gap-4">
      <ReviewsCardSkeleton title={5}>
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2].map((tile) => <Skeleton key={tile} className="h-[84px] rounded-inset" />)}
        </div>
      </ReviewsCardSkeleton>
      <ReviewsCardSkeleton title={16}>{cards}</ReviewsCardSkeleton>
      <ReviewsCardSkeleton title={16}>{cards}</ReviewsCardSkeleton>
      <ReviewsCardSkeleton title={16}>{cards}</ReviewsCardSkeleton>
    </div>
  );
}

export interface SectionShape {
  wide?: boolean;
  studio?: boolean;
  skeleton?: React.ReactNode;
}

/** The width and loading body each section's page uses; the plain rows at the default width otherwise. */
export function sectionShape(id: string): SectionShape {
  if (id === "rating-scale")
    return { wide: true, skeleton: <RatingScaleSkeleton /> };
  if (id === "competencies")
    return { studio: true, skeleton: <CompetenciesSkeleton /> };
  if (id === "reviews") return { skeleton: <ReviewsSkeleton /> };
  if (id === "planning") return { skeleton: <PlanningSkeleton /> };
  return {};
}

/** A section's page while anything above it loads: its real title, width and body shape. */
export function SettingsSectionSkeleton({ id }: { id: string }) {
  const label = usePerformanceSettingsLabel();
  return <SettingsPage title={label(id)} loading {...sectionShape(id)} />;
}
