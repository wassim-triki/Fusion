"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { YearPersonDto, YearStanding } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PersonInitials } from "@repo/performance-ui";
import { useYearPeople } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { reviewHref } from "@/lib/performance-routes";
import { personHref } from "./year-next";
import { dayMonth, firstName } from "./year-words";

/** The people a count stands for: the column's name and the standings it gathers. */
export interface PeopleOpen {
  label: string;
  standings: YearStanding[];
}

/**
 * The people behind a step's count (B-465), at the viewer's reach: each by name with where they stand, opening their
 * page, and their review once the round opened one.
 */
export function YearPeoplePanel({ cycleId, open, onClose }: { cycleId: string; open: PeopleOpen | null; onClose: () => void }) {
  const t = useTranslations("year.People");
  const people = useYearPeople(cycleId, open?.standings ?? null);
  return (
    <Sheet open={open !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[30rem]">
        <div className="grid gap-1 px-7 pt-6 pb-3">
          <SheetTitle className="type-section-title text-foreground">{open?.label}</SheetTitle>
          <SheetDescription className="type-body text-muted-foreground">
            {people.data ? t("count", { count: people.data.length }) : t("loading")}
          </SheetDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-8">
          {people.error ? (
            <ContentUnavailable error={people.error} onRetry={people.refetch} />
          ) : people.data ? (
            <ul className="grid divide-y divide-border">
              {people.data.map((person) => <Row key={person.employeeId} person={person} />)}
            </ul>
          ) : (
            <div className="grid gap-4 pt-2" aria-hidden>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="grid flex-1 gap-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-28" /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({ person }: { person: YearPersonDto }) {
  const t = useTranslations("year.People");
  const locale = useLocale();
  const stands = t(`stands.${person.standing}`, {
    day: person.since ? dayMonth(person.since, locale) : "",
    dated: person.since ? "yes" : "no",
    manager: firstName(person.managerName) || t("theirManager"),
  });
  const who = (
    <>
      <PersonInitials name={person.name} id={person.employeeId} size="md" />
      <span className="grid min-w-0">
        <b className="truncate type-control-strong text-foreground">{person.name}</b>
        <span className="truncate type-control text-muted-foreground">{stands}</span>
      </span>
    </>
  );
  return (
    <li className="flex items-center gap-3 py-2.5">
      {person.employeeKey ? (
        <a href={personHref(person.employeeKey)} className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-inset px-2 py-1 outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring">{who}</a>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 py-1">{who}</div>
      )}
      {person.reviewId ? (
        <Button asChild size="sm" variant="outline" className="shrink-0">
          <Link href={reviewHref(person.reviewId)}>{t("openReview")}</Link>
        </Button>
      ) : null}
    </li>
  );
}
