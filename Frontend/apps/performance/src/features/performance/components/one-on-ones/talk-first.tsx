"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { OneOnOneGoalDto, OneOnOneRowDto, TeamYearPersonDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { ArrowRight } from "@repo/ds/icons";
import { cn } from "@repo/ds/lib/utils";
import { Said } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useOneOnOne } from "../../api/use-conversations";
import { GoalState } from "../objective-record/goal-state";
import { em } from "../year/year-next";
import { firstName, fullDay } from "../year/year-words";
import { useOneOnOneWords } from "./one-on-one-lib";
import { GoalProgress } from "./series-record";

const risky = (status: string | null) => status === "AtRisk" || status === "OffTrack";

/** Whose goal is at risk or off track, the freshest news first: what they just said is what there is to talk about. */
export function talkFirst(rows: OneOnOneRowDto[], people: TeamYearPersonDto[] | undefined): OneOnOneRowDto[] {
  const news = new Map((people ?? []).filter((p) => p.goals.some((g) => risky(g.status))).map((p) => [p.employeeId, p.lastUpdateAt ?? ""]));
  return rows
    .filter((row) => news.has(row.with.employeeId))
    .sort((a, b) => news.get(b.with.employeeId)!.localeCompare(news.get(a.with.employeeId)!));
}

/** The goal in trouble they last wrote about. */
function goalOf(goals: OneOnOneGoalDto[] | undefined) {
  return (goals ?? []).filter((g) => risky(g.status)).sort((a, b) => (b.lastNoteAt ?? "").localeCompare(a.lastNoteAt ?? ""))[0];
}

/** The person to talk to first, with the reason under them: the goal, its line and their own words. */
export function TalkFirst({ row }: { row: OneOnOneRowDto }) {
  const t = useTranslations("oneOnOnes.TalkFirst");
  const w = useOneOnOneWords();
  const locale = useLocale();
  const series = useOneOnOne(row.seriesId);
  const goal = goalOf(series.data?.context?.goals);
  const at = row.nextMeetingAt ? w.timeBlock(row.nextMeetingAt) : null;
  return (
    <section className="grid gap-6 rounded-surface bg-card p-surface lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="talk-first">
      <div className="flex flex-col items-start gap-4 lg:py-2">
        <PersonInitials name={row.with.displayName} id={row.with.employeeId} size="xl" />
        <div className="grid gap-1.5">
          <h2 id="talk-first" className="type-page-title text-balance text-foreground">
            {t.rich("headline", { name: firstName(row.with.displayName), em })}
          </h2>
          {at ? (
            <p className="type-body text-foreground">
              {at.today ? t("meetToday", { time: at.time }) : t("meetOn", { day: fullDay(row.nextMeetingAt!, locale), time: at.time })}
            </p>
          ) : null}
        </div>
        <Button asChild className="mt-auto h-11 px-5 type-label">
          <Link href={`/one-on-ones/${row.seriesId}`}>
            {t("open")} <ArrowRight className="size-4" data-icon="inline-end" />
          </Link>
        </Button>
      </div>
      {goal ? (
        <div className="grid content-between gap-4 rounded-inset bg-inlay p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="min-w-0 type-section-title text-foreground">{goal.title}</h3>
            <GoalState status={goal.status!} since={null} />
          </div>
          <GoalProgress goal={goal} />
          {goal.lastNote ? <Said>{goal.lastNote}</Said> : null}
        </div>
      ) : series.isLoading ? (
        <Skeleton className="h-60 rounded-inset" />
      ) : null}
    </section>
  );
}

/** The others with a goal in trouble, side by side: who, which goal, where it stands and when they meet. */
export function AlsoAtRisk({ rows }: { rows: OneOnOneRowDto[] }) {
  const t = useTranslations("oneOnOnes.TalkFirst");
  return (
    <section className="grid gap-4 rounded-surface bg-card p-surface" aria-labelledby="also-at-risk">
      <h2 id="also-at-risk" className="type-section-title text-foreground">{t("others")}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {rows.map((row) => <RiskCard key={row.seriesId} row={row} />)}
      </ul>
    </section>
  );
}

function RiskCard({ row }: { row: OneOnOneRowDto }) {
  const w = useOneOnOneWords();
  const series = useOneOnOne(row.seriesId);
  const goal = goalOf(series.data?.context?.goals);
  const at = row.nextMeetingAt ? w.listTime(row.nextMeetingAt) : null;
  return (
    <li className="grid">
      <Link
        href={`/one-on-ones/${row.seriesId}`}
        className="flex flex-col gap-3 rounded-inset bg-inlay p-4 transition-colors hover:bg-foreground/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-3">
          <PersonInitials name={row.with.displayName} id={row.with.employeeId} size="lg" />
          <span className="min-w-0 truncate type-label text-foreground">{row.with.displayName}</span>
        </span>
        {goal ? <span className="line-clamp-2 type-body text-foreground">{goal.title}</span> : <Skeleton className="h-10" />}
        <span className="mt-auto flex items-center justify-between gap-2">
          {goal ? <GoalState status={goal.status!} since={null} /> : <span />}
          {at ? <span className={cn("type-body-secondary tabular-nums", at.today ? "text-primary-ink" : "text-foreground")}>{at.text}</span> : null}
        </span>
      </Link>
    </li>
  );
}
