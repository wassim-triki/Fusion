"use client";

import { OneOnOnesSkeleton } from "./one-on-one-skeletons";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@repo/auth";
import type { OneOnOneOwedActionDto, OneOnOnePersonDto, OneOnOneRowDto, OneOnOnesDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PageContainer, PageHeader, Section, StatusBadge } from "@repo/ds/shell";
import { Checkbox } from "@repo/ds/components/ui/checkbox";
import { toast } from "@repo/ds/toast";
import { cn } from "@repo/ds/lib/utils";
import { PersonInitials } from "@repo/performance-ui";
import { ArrowRight, CalendarCheck, Plus } from "@repo/ds/icons";
import { useOneOnOne, useOneOnOnes, useSetOwedActionDone } from "../../api/use-conversations";
import { useCurrentCycle, useTeamYear } from "../../api/use-performance";
import { ContentUnavailable } from "../content-unavailable";
import { CalendarLink } from "./calendar-link";
import { formatDay, useAgendaText, useOneOnOneWords } from "./one-on-one-lib";
import { SourceWell, TopicLine } from "./one-on-one-parts";
import { AlsoAtRisk, TalkFirst, talkFirst } from "./talk-first";
import { StartOneOnOnesDialog, StartWithManager } from "./start-one-on-ones";
import { em, NextCard } from "../year/year-next";
import { useTranslations } from "next-intl";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import { useFormat } from "@repo/ds/lib/use-format";

/** People with a goal in trouble shown under the first; any more stay in the list. */
const ALSO_AT_RISK = 4;

/**
 * The 1:1s workspace (D-12, S-02): who to talk to and about what. A manager's page leads with the person whose goal is in
 * trouble, then the others like them, then every other 1:1 by week, the one with your own manager among them; with
 * nobody in trouble, or no team, it leads with the next 1:1. Someone with no 1:1s yet gets one job: starting them. Not
 * cycle-bound.
 */
export function OneOnOnesWorkspace() {
  const query = useOneOnOnes();
  const leads = Boolean(query.data?.reports.length);
  const cycle = useCurrentCycle(leads);
  const team = useTeamYear(leads ? (cycle.data?.cycle.id ?? null) : null);
  if (query.error) return <ContentUnavailable error={query.error} onRetry={query.refetch} />;
  // Who to talk to first leads the page, so it waits for the team's goals; if they can't be read it leads with the next 1:1.
  if (!query.data || (leads && (cycle.isLoading || team.isLoading))) return <OneOnOnesSkeleton />;
  return <Workspace data={query.data} first={talkFirst(query.data.reports, team.data?.people)} />;
}

function Workspace({ data, first }: { data: OneOnOnesDto; first: OneOnOneRowDto[] }) {
  const t = useTranslations("oneOnOnes.Workspace");
  const { user } = useAuth();
  const [starting, setStarting] = useState<OneOnOnePersonDto | null>(null);
  const active = [...(data.withManager ? [data.withManager] : []), ...data.reports];
  const next = active.filter((r) => r.nextMeetingAt).sort((a, b) => a.nextMeetingAt!.localeCompare(b.nextMeetingAt!))[0] ?? null;
  const hasTeam = data.reports.length > 0 || data.startWithReports.length > 0;

  // Nobody to meet: say why in one line.
  if (!data.withManager && !data.startWithManager && !hasTeam && data.ended.length === 0) {
    return (
      <PageContainer>
        <PageHeader className="mb-4" title={t("n11s")} />
        <p className="mt-6 type-body-secondary text-muted-foreground">
          {data.lineAvailable ? t("youHaveNoManagerOr") : t("yourReportingLineCouldntBe")}
        </p>
      </PageContainer>
    );
  }

  const heroIsManagerSeries = next !== null && next === data.withManager;

  const [lead, ...others] = first.slice(0, 1 + ALSO_AT_RISK);
  const listed = new Set(first.slice(0, 1 + ALSO_AT_RISK).map((row) => row.seriesId));
  const rest = [
    ...data.reports.filter((row) => !listed.has(row.seriesId)),
    ...(data.withManager && !(heroIsManagerSeries && !lead) ? [data.withManager] : []),
  ].sort((a, b) => (a.nextMeetingAt ?? "9").localeCompare(b.nextMeetingAt ?? "9"));
  const toStart = [...data.startWithReports, ...(hasTeam && data.startWithManager ? [data.startWithManager] : [])].map((option) => option.with);
  const owed = data.myActions.length > 0 ? (
    <Section tour={PERFORMANCE_SPOTS.oneOnOnesActions} title={t("actionsYouOwe")}>
      <OwedActions actions={data.myActions} />
    </Section>
  ) : null;

  const main = (
    <div className="grid gap-5">
      {data.startWithManager && !hasTeam && !data.withManager ? (
        <StartWithManager me={user?.fullName ?? ""} meId={user?.employeeId ?? null} manager={data.startWithManager.with} defaultCadence={data.defaultCadence} />
      ) : lead ? (
        <>
          <div data-tour={PERFORMANCE_SPOTS.oneOnOnesNext}><TalkFirst row={lead} /></div>
          {others.length > 0 ? <AlsoAtRisk rows={others} /> : null}
        </>
      ) : next ? (
        <div data-tour={PERFORMANCE_SPOTS.oneOnOnesNext}>
          <NextUp row={next} />
        </div>
      ) : null}

      {hasTeam ? owed : null}

      {rest.length + toStart.length > 0 ? (
        <div data-tour={PERFORMANCE_SPOTS.oneOnOnesTeam}>
          <ByWeek title={lead ? t("otherOneOnOnes") : t("yourOneOnOnes")} rows={rest} manager={data.withManager} toStart={toStart} onStart={setStarting} />
        </div>
      ) : null}

      {!data.lineAvailable ? (
        <p className="type-body-secondary text-muted-foreground">{t("yourReportingLineCouldntBe2")}</p>
      ) : null}
      {data.ended.length > 0 ? <EndedLine rows={data.ended} /> : null}
    </div>
  );

  return (
    <PageContainer width="wide">
      <PageHeader
        className="mb-4"
        title={t("n11s")}
        actions={active.length > 0 ? (
          <CalendarLink trigger={<Button variant="outline" data-tour={PERFORMANCE_SPOTS.oneOnOnesCalendar}><CalendarCheck className="size-4" data-icon="inline-start" />{t("inYourCalendar")}</Button>} />
        ) : undefined}
      />
      <div className="mt-6">
        {hasTeam || !owed ? main : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0">{main}</div>
            <aside className="lg:sticky lg:top-bar-6">{owed}</aside>
          </div>
        )}
      </div>
      {starting ? <StartOneOnOnesDialog person={starting} defaultCadence={data.defaultCadence} onClose={() => setStarting(null)} /> : null}
    </PageContainer>
  );
}

// ── Next up ────────────────────────────────────────────────────────────────────

/**
 * The one conversation that matters now (B-425), written like the Year's next step (D-105): when, with whom, the way
 * in, the first lines of the agenda, led by what came up since you met.
 */
function NextUp({ row }: { row: OneOnOneRowDto }) {
  const w = useOneOnOneWords();
  const t = useTranslations("oneOnOnes.NextUp");
  const series = useOneOnOne(row.seriesId);
  const meeting = series.data?.upcoming ?? null;
  const agendaText = useAgendaText();
  // What this 1:1 is about: points people added and what came up since they met. The starter questions only when there's nothing else.
  const agenda = meeting?.agenda ?? [];
  const subjects = [
    ...agenda.filter((item) => item.sourceKind !== "Starter").map((item) => ({ id: item.id, kind: item.sourceKind, text: agendaText(item), author: item.authorEmployeeId, done: item.discussed })),
    ...(meeting?.suggestions ?? []).map((s) => ({ id: `${s.kind}:${s.sourceId}`, kind: s.kind, text: s.goalTitle ?? s.label, author: "", done: false })),
  ];
  const shown = subjects.length > 0 ? subjects : agenda.map((item) => ({ id: item.id, kind: item.sourceKind, text: agendaText(item), author: item.authorEmployeeId, done: item.discussed }));
  const href = `/one-on-ones/${row.seriesId}`;
  const names = series.data ? new Map([[series.data.manager.employeeId, series.data.manager.displayName], [series.data.report.employeeId, series.data.report.displayName]]) : new Map<string, string>();
  const at = w.timeBlock(row.nextMeetingAt!);
  const first = row.with.displayName.trim().split(/\s+/)[0] ?? row.with.displayName;

  return (
    <NextCard
      caret={null}
      eyebrow={t("nextUp")}
      when={`${at.day}, ${at.time}`}
      headline={t.rich("headline", { name: first, howSoon: w.howSoon(row.nextMeetingAt!).toLowerCase(), em })}
      action={
        <Button asChild className="h-12 px-[22px] type-label">
          <Link href={href}>{t("open11")} <ArrowRight className="size-4" data-icon="inline-end" /></Link>
        </Button>
      }
    >
      {series.isLoading ? (
        <div className="grid gap-2"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-5 w-1/2" /></div>
      ) : shown.length > 0 ? (
        <ul className="grid gap-2">
          {shown.slice(0, 4).map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-2.5">
              {item.kind ? <SourceWell kind={item.kind} size="sm" /> : <PersonInitials name={names.get(item.author)} id={item.author} size="xs" className="mx-0.5" />}
              <span className={cn("min-w-0 truncate type-body", item.done ? "text-muted-foreground line-through" : "text-foreground")}>{item.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </NextCard>
  );
}

// ── The other 1:1s ─────────────────────────────────────────────────────────────

/** The Monday `weeks` after this week's, at midnight. */
function monday(weeks: number): number {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7) + weeks * 7);
  return day.getTime();
}

/** Every other 1:1 in the week it falls: this week, next week, later. Whoever isn't meeting yet closes the last one. */
function ByWeek({ title, rows, manager, toStart, onStart }: {
  title: string;
  rows: OneOnOneRowDto[];
  manager: OneOnOneRowDto | null;
  toStart: OneOnOnePersonDto[];
  onStart: (person: OneOnOnePersonDto) => void;
}) {
  const t = useTranslations("oneOnOnes.ByWeek");
  const [next, after] = [monday(1), monday(2)];
  const at = (row: OneOnOneRowDto) => (row.nextMeetingAt ? new Date(row.nextMeetingAt).getTime() : Infinity);
  const weeks = [
    { key: "thisWeek" as const, rows: rows.filter((row) => at(row) < next), start: [] },
    { key: "nextWeek" as const, rows: rows.filter((row) => at(row) >= next && at(row) < after), start: [] },
    { key: "later" as const, rows: rows.filter((row) => at(row) >= after), start: toStart },
  ].filter((week) => week.rows.length + week.start.length > 0);
  return (
    <section aria-labelledby="by-week" className="grid gap-4 rounded-surface bg-card p-surface">
      <h2 id="by-week" className="type-section-title text-foreground">{title}</h2>
      <div className="grid gap-4 lg:auto-cols-fr lg:grid-flow-col">
        {weeks.map((week) => (
          <div key={week.key} className="grid content-start gap-1 rounded-inset bg-inlay p-2.5">
            <h3 className="px-2.5 pt-1.5 pb-1 type-control-strong text-foreground">{t(week.key)}</h3>
            <ul className="grid">
              {week.rows.map((row) => <WeekRow key={row.seriesId} row={row} isManager={row === manager} inWeek={week.key !== "later"} />)}
              {week.start.map((person) => <StartRow key={person.employeeId} person={person} onStart={() => onStart(person)} />)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function WeekRow({ row, isManager, inWeek }: { row: OneOnOneRowDto; isManager: boolean; inWeek: boolean }) {
  const w = useOneOnOneWords();
  const t = useTranslations("oneOnOnes.ByWeek");
  const at = row.nextMeetingAt ? w.listTime(row.nextMeetingAt, inWeek) : null;
  return (
    <li>
      <Link
        href={`/one-on-ones/${row.seriesId}`}
        className="flex min-h-13 items-center gap-3 rounded-control px-2.5 py-2 transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PersonInitials name={row.with.displayName} id={row.with.employeeId} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate type-label text-foreground">{row.with.displayName}</span>
          {isManager ? <span className="type-body-secondary text-foreground">{t("yourManager")}</span> : null}
          {row.topics.length > 0 ? <TopicLine topics={row.topics} /> : null}
          {row.overdueActions > 0 ? <span className="type-body-secondary text-destructive">{t("overdue", { overdueActions: row.overdueActions })}</span> : null}
        </span>
        <span className={cn("shrink-0 tabular-nums", at?.today ? "type-control-strong text-primary-ink" : "type-body-secondary text-foreground")}>
          {at ? at.text : t("notSet")}
        </span>
      </Link>
    </li>
  );
}

function StartRow({ person, onStart }: { person: OneOnOnePersonDto; onStart: () => void }) {
  const t = useTranslations("oneOnOnes.ByWeek");
  return (
    <li className="flex min-h-13 items-center gap-3 px-2.5 py-2">
      <PersonInitials name={person.displayName} id={person.employeeId} />
      <span className="min-w-0 flex-1 truncate type-label text-foreground">{person.displayName}</span>
      <Button size="sm" variant="outline" onClick={onStart}>
        <Plus className="size-4" data-icon="inline-start" /> {t("start11s")}
      </Button>
    </li>
  );
}

function EndedLine({ rows }: { rows: OneOnOneRowDto[] }) {
  const format = useFormat();
  const t = useTranslations("oneOnOnes.EndedLine");
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => (
        <li key={row.seriesId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusBadge tone="muted">{t("ended")}</StatusBadge>
          <span className="type-body-secondary text-muted-foreground">
            {row.with.displayName}
            {row.endedAt ? " " + t("ended2", { endedAt: formatDay(row.endedAt, format.locale) }) : ""}
          </span>
          <Link href={`/one-on-ones/${row.seriesId}`} className="type-meta text-foreground hover:underline">
            {t("showHistory")}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ── What you owe ───────────────────────────────────────────────────────────────

/** What the caller owes across their 1:1s: ticking one marks it done there and then, with an Undo. */
function OwedActions({ actions }: { actions: OneOnOneOwedActionDto[] }) {
  const format = useFormat();
  const t = useTranslations("oneOnOnes.OwedActions");
  const setDone = useSetOwedActionDone();
  const [ticking, setTicking] = useState<string | null>(null);

  const tick = async (action: OneOnOneOwedActionDto) => {
    setTicking(action.actionId);
    try {
      await setDone.mutateAsync({ seriesId: action.seriesId, actionId: action.actionId, done: true });
      toast.success(t("done"), {
        action: { label: t("undo"), onClick: () => setDone.mutate({ seriesId: action.seriesId, actionId: action.actionId, done: false }) },
      });
    } catch {
      // The failure reports itself; the row stays open.
    } finally {
      setTicking(null);
    }
  };

  return (
    <ul className="-mx-2.5 grid gap-1">
      {actions.slice(0, 5).map((action) => (
        <li key={action.actionId} className="flex items-start gap-3 rounded-control px-2.5 py-2 hover:bg-inlay">
          <Checkbox
            className="mt-0.5 size-5"
            checked={ticking === action.actionId}
            disabled={ticking !== null}
            onCheckedChange={(checked) => { if (checked) void tick(action); }}
            aria-label={t("markDone", { text: action.text })}
          />
          <Link href={`/one-on-ones/${action.seriesId}`} className="min-w-0 flex-1">
            <span className="block type-body text-foreground hover:underline">{action.text}</span>
            <span className="block type-body-secondary text-foreground">{t("n11With", { displayName: action.with.displayName })}</span>
          </Link>
          {action.dueDate ? (
            <StatusBadge tone={action.overdue ? "danger" : "neutral"}>{action.overdue ? t("overdue") : format.date(action.dueDate)}</StatusBadge>
          ) : null}
        </li>
      ))}
      {actions.length > 5 ? <li className="px-2.5 type-meta text-muted-foreground">{t("more", { value: actions.length - 5 })}</li> : null}
    </ul>
  );
}
