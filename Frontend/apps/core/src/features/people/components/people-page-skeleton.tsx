"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@repo/auth";
import { Skeleton } from "@repo/ds";
import { PageHeader } from "@repo/ds/shell";
import { canAccessEmployeeRoster } from "@/lib/employee-roster-access";

/**
 * People's skeleton in the shape People will take (user, 2026-12-02): a table for HR, cards for everyone else, as
 * PeoplePage decides. The viewer is read after mount, so the server's first frame and the browser's agree.
 */
export function PeopleSkeleton() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  // Known at once when moving within the app (the user is in memory); only a cold load waits for the mount.
  const [cards, setCards] = useState<boolean | null>(() => (user ? !canAccessEmployeeRoster(user) || searchParams.get("layout") === "cards" : null));
  useEffect(() => {
    if (user) setCards(!canAccessEmployeeRoster(user) || searchParams.get("layout") === "cards");
  }, [user, searchParams]);
  // Until the viewer is known, cards: what most people get; only HR switches to the table, and only on a cold load.
  return cards === false ? <PeoplePendingContent /> : <PeopleCardsPending />;
}

export function PeopleCardsPending() {
  const t = useTranslations("frame.skeletons");
  const card = (i: number) => (
    <div key={i} className="overflow-hidden rounded-surface bg-card">
      <div className="grid justify-items-center gap-2 px-4 pt-6 pb-4">
        <Skeleton className="size-[4.25rem] rounded-full" />
        <Skeleton className="mt-1 h-4 w-32" />
        <Skeleton className="h-3 w-40" />
        <div className="mt-1 flex gap-1.5"><Skeleton className="h-6 w-24 rounded-full" /><Skeleton className="h-6 w-16 rounded-full" /></div>
      </div>
      <div className="flex items-center gap-2 border-t border-border py-2.5 pe-3 ps-3.5"><Skeleton className="size-6 rounded-full" /><Skeleton className="h-3 flex-1" /><Skeleton className="size-6 rounded-control" /></div>
    </div>
  );
  const grid = (from: number, count: number) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: count }, (_, i) => card(from + i))}</div>
  );
  return (
    <div aria-busy aria-label={t("loadingPeople")}>
      {/* The page's header: its title, and the count under it. */}
      <PageHeader title={t("people")} description={<Skeleton className="mt-1 h-4 w-24" />} />
      <div aria-hidden="true" className="grid gap-4">
        {/* The toolbar's controls as they are: white with a line on the page, a quiet bar inside. */}
        <div className="flex gap-3">
          <div className="flex h-8 w-72 max-w-full items-center gap-2 rounded-control border border-border bg-card px-2.5"><Skeleton className="size-4 rounded-full" /><Skeleton className="h-3 w-32" /></div>
          <div className="flex h-8 w-24 items-center rounded-control border border-border bg-card px-2.5"><Skeleton className="h-3 w-14" /></div>
        </div>
        {/* One heading under the search (Your team, and whose team on the right), then the cards. */}
        <div className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3"><Skeleton className="h-6 w-28" /><Skeleton className="h-3.5 w-32" /></div>
          {grid(0, 8)}
        </div>
      </div>
    </div>
  );
}

const tableGrid = "grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.35fr)_minmax(0,1.1fr)_minmax(0,1.15fr)_minmax(0,0.7fr)_minmax(0,0.6fr)] items-center gap-6 px-6";

/** HR's table: the search and filters in the card, the columns, ten people. Safe before the viewer is known. */
export function PeoplePendingContent() {
  const t = useTranslations("frame.skeletons");
  return (
    <div aria-busy aria-label={t("loadingPeople")}>
      <PageHeader title={t("people")} description={<Skeleton className="mt-1 h-4 w-24" />} />
      <div aria-hidden="true" className="overflow-hidden rounded-surface bg-card">
        <div className="flex h-14 items-center gap-5 px-6">
          <Skeleton className="h-8 w-64" />
          {[0, 1, 2, 3].map((filter) => <Skeleton key={filter} className="h-3.5 w-14" />)}
          <Skeleton className="ms-auto h-8 w-40" />
        </div>
        <div className={`${tableGrid} h-10 bg-inlay`}>
          {[0, 1, 2, 3, 4, 5].map((column) => <Skeleton key={column} className="h-3 w-14 bg-foreground/10" />)}
        </div>
        {Array.from({ length: 10 }, (_, row) => (
          <div key={row} className={`${tableGrid} h-14 border-t border-border`}>
            <div className="flex items-center gap-3"><Skeleton className="size-8 shrink-0 rounded-full" /><Skeleton className="h-4 w-28" /></div>
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3.5 w-3/5" />
            <div className="flex items-center gap-2"><Skeleton className="size-6 shrink-0 rounded-full" /><Skeleton className="h-3.5 w-24" /></div>
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-12" />
          </div>
        ))}
        <div className="flex h-12 items-center justify-between border-t border-border px-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-64" />
        </div>
      </div>
    </div>
  );
}
