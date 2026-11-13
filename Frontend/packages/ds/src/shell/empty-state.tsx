"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "../lib/utils";
import { Button } from "../components/ui/button";

/*
 * Empty states, one family by situation (D-120). No dashed box, no inbox icon, no drawing (drawings are for
 * failures, `PageState`). Each says the one precise thing in a few words and offers one action where one belongs.
 *   E1 first use        → EmptyGhost: the page's real shape, faint, with one line and one action over it
 *   E2 empty part       → EmptyPart: in the part's own frame, striped, one line, one action for whoever can fill it
 *   E3 fine to be empty → EmptyNote: a few words where the list would be
 *   E4 filtered to none → EmptyFiltered: what matched nothing, and Clear filters
 *   E5 searched to none → EmptySearch: the words searched for
 *   E6 a chart, no data → EmptyChart: the chart's frame and axis with a striped band and one line
 *   E7 not yet, waiting → EmptyWaiting: when it opens (a date tile) or who it waits on, with a nudge where one belongs
 * A whole page with nothing to show (no team, a closed review) is EmptyPage: the serif line, a short reason, one action.
 */

/** E1: the page's own layout, faint and inert, with the one thing to do over it. `children` is the ghost. */
export function EmptyGhost({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <div aria-hidden inert className="pointer-events-none select-none opacity-45 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
        {children}
      </div>
      <div className="absolute inset-x-0 top-16 flex justify-center px-6">
        <div className="flex max-w-md flex-col items-center gap-2 rounded-surface bg-popover px-7 py-6 text-center shadow-overlay">
          <h2 className="text-balance font-editorial text-[1.375rem] font-medium leading-tight text-foreground">{title}</h2>
          {description ? <p className="text-pretty text-sm text-muted-foreground">{description}</p> : null}
          {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}

/** E2: a record's empty part, in place: the part's own frame, striped, its one line and one action. */
export function EmptyPart({ title, action, className }: { title: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-20 flex-wrap items-center justify-between gap-3 rounded-control bar-stripes px-4 py-3.5", className)}>
      <p className="text-sm text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}

/** E3: a list that's fine empty says so in a few words, where the list would be. */
export function EmptyNote({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("py-1.5 text-sm text-muted-foreground", className)}>{children}</p>;
}

/** E4: nothing matched the filters; one way back. */
export function EmptyFiltered({ title, onClear, className }: { title?: string; onClear?: () => void; className?: string }) {
  const t = useTranslations("ds.empty");
  return (
    <div className={cn("flex flex-wrap items-center gap-3 py-1.5", className)}>
      <p className="text-sm text-muted-foreground">{title ?? t("filtered")}</p>
      {onClear ? (
        <Button variant="outline" size="sm" onClick={onClear}>{t("clearFilters")}</Button>
      ) : null}
    </div>
  );
}

/** E5: nothing found for the words searched for. */
export function EmptySearch({ query, className }: { query: string; className?: string }) {
  const t = useTranslations("ds.empty");
  return <p className={cn("py-1.5 text-sm text-muted-foreground", className)}>{t("searched", { query: query.trim() })}</p>;
}

/** E6: a chart with no data keeps its frame and axis; a striped band where the data will be, one line on it. */
export function EmptyChart({ title, className }: { title: string; className?: string }) {
  return (
    <div className={cn("relative flex min-h-40 flex-col justify-end", className)}>
      <div className="relative flex h-16 items-center justify-center rounded-control bar-stripes">
        <p className="rounded-control bg-card px-2.5 py-1 text-sm text-muted-foreground">{title}</p>
      </div>
      <div aria-hidden className="mt-2 border-t border-border" />
    </div>
  );
}

/** E7: not yet, or waiting on someone: the date it opens as a small calendar tile, or the face it waits on. */
export function EmptyWaiting({
  title,
  when,
  mark,
  action,
  className,
}: {
  title: ReactNode;
  /** The day it opens (yyyy-mm-dd), drawn as a calendar tile. */
  when?: string | null;
  /** Instead of a date: whose turn it is (a face). */
  mark?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3.5 py-1", className)}>
      {when ? <DayTile day={when} /> : mark}
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}

function DayTile({ day }: { day: string }) {
  const locale = useLocale();
  const date = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  const month = new Intl.DateTimeFormat(locale, { month: "short" }).format(date);
  return (
    <span aria-hidden className="grid w-11 shrink-0 overflow-hidden rounded-control bg-inlay text-center">
      <span className="bg-primary-tint py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-primary-ink">{month}</span>
      <span className="py-1 text-base font-semibold tabular-nums text-foreground">{date.getDate()}</span>
    </span>
  );
}

/** A whole page with nothing to show (no team, a closed review): the serif line, a short reason, one action. */
export function EmptyPage({
  title,
  description,
  action,
  headingLevel = 2,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const Heading = headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={cn("mx-auto flex max-w-[36rem] flex-col items-center gap-2 px-6 py-16 text-center", className)}>
      <Heading className="text-balance font-editorial text-[1.625rem] font-medium leading-tight text-foreground">{title}</Heading>
      {description ? <p className="max-w-[48ch] text-pretty text-[0.9375rem] text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
