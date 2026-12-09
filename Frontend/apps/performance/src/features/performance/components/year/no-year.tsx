"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  tourStepDone,
  useTourBoard,
  SETUP_STEP_TOUR,
  TOUR_PARAM,
} from "@repo/auth";
import { Button } from "@repo/ds/components/ui/button";
import { dateFormatter } from "@repo/ds/lib/dates";
import { PageContainer } from "@repo/ds/shell";
import { useYearSetup } from "../../api/use-performance";
import { PERFORMANCE_SPOTS, YEAR_TOUR } from "../screen-tours";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { AvatarStack } from "@repo/performance-ui";
import { YearDial, YearDialSkeleton, type DialStop } from "./year-dial";

const toDate = (iso: string) =>
  new Date(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10))
  );

/**
 * Performance with no year yet (B-518, B-090, B-675): the year it would be as its dial, the three stops where they fall
 * and the people they involve, and for an administrator Set up the year (its tour is offered from the sidebar, B-518).
 * A draft says it is being set up and continues it. Someone who can't set it up sees the stops where they usually fall.
 */
export function NoYear({
  draftName,
  administers,
}: {
  draftName: string | null;
  administers: boolean;
}) {
  const t = useTranslations("year.NoYear");
  const page = useTranslations("year.YearPage");
  const locale = useLocale();
  const setup = useYearSetup({ enabled: administers });
  const { running } = useTourBoard();
  const year = setup.data?.year;
  const short = dateFormatter({ month: "short" }, locale);
  const long = dateFormatter({ month: "long" }, locale);
  const range = dateFormatter(
    { day: "numeric", month: "short", year: "numeric" },
    locale
  );

  const now = new Date();
  const start = year ? toDate(year.startDate) : now;
  const end = year
    ? toDate(year.endDate)
    : new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  // Where a day falls on the dial, in months from the start.
  const at = (date: Date) =>
    ((date.getTime() - start.getTime()) / (end.getTime() - start.getTime())) *
    12;
  const on = (iso: string | null | undefined, usual: number) =>
    iso ? Math.min(12, Math.max(0, at(toDate(iso)))) : usual;
  const span = (from: number, to: number) => ({
    from,
    to: Math.max(to, from + 0.3),
  });
  const checkIn = year
    ? year.midYearCheckInOn
      ? on(year.midYearCheckInOn, 6.4)
      : null
    : 6.4;
  const stops: DialStop[] = [
    {
      key: "goals",
      title: t("goals.title"),
      ...span(0.02, on(year?.planningEndsOn, 1)),
    },
    ...(checkIn === null
      ? []
      : [
          {
            key: "checkIns" as const,
            title: t("checkIns.title"),
            ...span(checkIn - 0.3, checkIn + 0.3),
          },
        ]),
    {
      key: "reviews",
      title: t("reviews.title"),
      ...span(on(year?.reviewOpensOn, 9.75), on(year?.resultsOutOn, 11.2)),
    },
  ];
  const today = year ? at(now) : 0;
  const months = Array.from({ length: 12 }, (_, i) =>
    short.format(new Date(start.getFullYear(), start.getMonth() + i, 1))
  );
  const when = (iso: string | null | undefined) =>
    iso ? ` ${long.format(toDate(iso))}` : "";
  const name = year?.name ?? draftName ?? "";
  const label = [
    name,
    `${t("goals.title")}${when(year?.startDate)}`,
    ...(checkIn === null
      ? []
      : [`${t("checkIns.title")}${when(year?.midYearCheckInOn)}`]),
    `${t("reviews.title")}${when(year?.reviewOpensOn)}`,
  ]
    .filter(Boolean)
    .join(", ");
  const people = setup.data?.everyone ?? [];
  const loading = administers && !setup.data && !setup.error;

  // The year tour's last step waits on Set up the year, which carries the tour on to the year's setup.
  const setupHref =
    running === YEAR_TOUR
      ? `/year/setup?${TOUR_PARAM}=${SETUP_STEP_TOUR.performance}`
      : "/year/setup";

  const dates = year
    ? t("dates", { start: range.format(start), end: range.format(end) })
    : null;

  // The year beside its dial: what it is, who's in and the action on the left, the dial filling the rest (B-675).
  return (
    <PageContainer width="wide">
      <div className="grid min-h-[calc(100dvh-7.5rem)] items-center gap-8 text-center lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-12 lg:text-start">
        <div className="grid justify-items-center gap-5 lg:justify-items-start lg:ps-16">
          <div className="grid gap-2">
            <h1 className="text-balance font-editorial text-[3rem] font-medium leading-[1.05] text-foreground">
              {draftName ? page("beingSetUp", { name: draftName }) : page("noYear")}
            </h1>
            {loading ? (
              <Skeleton className="my-0.5 h-[18px] w-52" />
            ) : (
              <p className="text-[0.9375rem] text-muted-foreground">
                {administers ? dates : page("noYearYet")}
              </p>
            )}
          </div>
          {loading ? (
            <div className="flex items-center gap-3">
              <div className="flex">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton
                    key={i}
                    className={`size-10 rounded-full ring-2 ring-background${i ? " -ms-2.5" : ""}`}
                  />
                ))}
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
          ) : people.length > 0 ? (
            <div className="flex items-center gap-3">
              <AvatarStack
                names={people.map((p) => p.name)}
                ids={people.map((p) => p.employeeId)}
                size="lg"
                max={6}
              />
              <span className="text-[0.9375rem] text-muted-foreground">
                {t("people", { count: setup.data?.peopleCount || people.length })}
              </span>
            </div>
          ) : null}
          {loading ? (
            <Skeleton className="mt-1 h-9 w-[150px] rounded-control" />
          ) : administers ? (
            <Button
              asChild
              size="lg"
              className="mt-1 min-w-[150px]"
              data-tour={PERFORMANCE_SPOTS.yearSetUp}
            >
              <Link
                href={setupHref}
                onClick={() => tourStepDone(PERFORMANCE_SPOTS.yearSetUp)}
              >
                {draftName ? page("continueSetup") : page("setUpTheYear")}
              </Link>
            </Button>
          ) : null}
        </div>

        <div
          data-tour={PERFORMANCE_SPOTS.yearStops}
          className="grid justify-items-center"
        >
          {loading ? (
            <YearDialSkeleton />
          ) : (
            <YearDial
              months={months}
              stops={stops}
              today={today >= 0 && today <= 12 ? today : null}
              todayLabel={t("today")}
              name={name}
              people={people}
              label={label}
            />
          )}
        </div>
      </div>
    </PageContainer>
  );
}
