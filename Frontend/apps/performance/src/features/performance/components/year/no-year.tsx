"use client";

import { Fragment } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  startTour,
  tourStepDone,
  useTourBoard,
  SETUP_STEP_TOUR,
  TOUR_PARAM,
} from "@repo/auth";
import { Button } from "@repo/ds/components/ui/button";
import { dateFormatter } from "@repo/ds/lib/dates";
import {
  ChevronRight,
  OneOnOnes,
  Route,
  Star,
  Target,
  type IconComponent,
} from "@repo/ds/icons";
import { PageContainer } from "@repo/ds/shell";
import { useYearSetup } from "../../api/use-performance";
import { PERFORMANCE_SPOTS, YEAR_TOUR } from "../screen-tours";

const toDate = (iso: string) =>
  new Date(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10))
  );

/**
 * Performance with no year yet (B-518, B-090's Three stops): the year it would be, its three stops with their months,
 * and for an administrator Set up the year beside Show me how. A draft says it's being set up and continues it.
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
  const month = dateFormatter({ month: "long" }, locale);
  const long = dateFormatter(
    { weekday: "short", day: "numeric", month: "short", year: "numeric" },
    locale
  );
  const when = (iso: string | null | undefined) =>
    iso ? month.format(toDate(iso)) : null;
  const stops: {
    key: "goals" | "checkIns" | "reviews";
    icon: IconComponent;
    month: string | null;
  }[] = [
    { key: "goals", icon: Target, month: when(year?.startDate) },
    { key: "checkIns", icon: OneOnOnes, month: when(year?.midYearCheckInOn) },
    { key: "reviews", icon: Star, month: when(year?.reviewOpensOn) },
  ];
  // Show me how's last step waits on Set up the year, which carries the tour on to the year's setup.
  const setupHref =
    running === YEAR_TOUR
      ? `/year/setup?${TOUR_PARAM}=${SETUP_STEP_TOUR.performance}`
      : "/year/setup";

  return (
    <PageContainer>
      <div className="mx-auto grid max-w-[860px] justify-items-center gap-9 pt-16 pb-16 text-center">
        <div className="grid gap-2">
          <h1 className="text-balance font-editorial text-[2.375rem] font-medium leading-tight text-foreground">
            {draftName
              ? page("beingSetUp", { name: draftName })
              : page("noYear")}
          </h1>
          <p className="text-[0.9375rem] text-muted-foreground">
            {year
              ? t("dates", {
                  name: year.name,
                  start: long.format(toDate(year.startDate)),
                  end: long.format(toDate(year.endDate)),
                })
              : administers
                ? " "
                : page("noYearYet")}
          </p>
        </div>

        <ol
          data-tour={PERFORMANCE_SPOTS.yearStops}
          className="grid w-full gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"
        >
          {stops.map((stop, index) => (
            <Fragment key={stop.key}>
              {index > 0 ? (
                <ChevronRight
                  className="mx-auto hidden size-4 text-muted-foreground sm:block"
                  aria-hidden
                />
              ) : null}
              <li className="grid h-full content-start justify-items-start gap-2 rounded-surface bg-card p-[22px] text-start">
                <span className="grid size-10 place-items-center rounded-full bg-primary-tint text-primary-ink">
                  <stop.icon className="size-5" aria-hidden />
                </span>
                <span className="mt-2 font-editorial text-[1.3125rem] font-medium leading-tight text-foreground">
                  {t(`${stop.key}.title`)}
                </span>
                <span className="text-[0.84375rem] text-muted-foreground">
                  {t(`${stop.key}.body`)}
                </span>
                {stop.month ? (
                  <span className="mt-1.5 type-label text-foreground">
                    {stop.month}
                  </span>
                ) : null}
              </li>
            </Fragment>
          ))}
        </ol>

        {administers ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button
              asChild
              size="lg"
              className="min-w-[150px]"
              data-tour={PERFORMANCE_SPOTS.yearSetUp}
            >
              <Link
                href={setupHref}
                onClick={() => tourStepDone(PERFORMANCE_SPOTS.yearSetUp)}
              >
                {draftName ? page("continueSetup") : page("setUpTheYear")}
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="min-w-[150px]"
              onClick={() => startTour(YEAR_TOUR)}
            >
              <Route className="size-4" data-icon="inline-start" aria-hidden />
              {t("showMeHow")}
            </Button>
          </div>
        ) : null}
      </div>
    </PageContainer>
  );
}
