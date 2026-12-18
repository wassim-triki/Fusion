"use client";

import { OneOnOnesSkeleton } from "./one-on-one-skeletons";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@repo/auth";
import type { AgendaSourceKind, OneOnOneOwedActionDto, OneOnOnePersonDto, OneOnOneRowDto, OneOnOnesDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PageContainer, PageHeader, Section, StatusBadge } from "@repo/ds/shell";
import { Checkbox } from "@repo/ds/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@repo/ds/lib/utils";
import { PersonInitials } from "@repo/performance-ui";
import { ArrowRight, CalendarCheck, ChevronRight, Plus } from "@repo/ds/icons";
import { useOneOnOne, useOneOnOnes, useSetOwedActionDone } from "../../api/use-conversations";
import { ContentUnavailable } from "../content-unavailable";
import { CalendarLink } from "./calendar-link";
import { formatDay, shortDay, useAgendaText, useOneOnOneWords } from "./one-on-one-lib";
import { RhythmScale, RhythmStrip, SourceWell, TimeBlock, TopicLine } from "./one-on-one-parts";
import { StartOneOnOnesDialog, StartWithManager } from "./start-one-on-ones";
import { em, NextCard, type NextColumn } from "../year/year-next";
import { useTranslations } from "next-intl";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import { useFormat } from "@repo/ds/lib/use-format";

/**
 * The 1:1s workspace (D-12, S-02). It leads with the next conversation and what to bring to it, then the team's
 * rhythm: who you meet, how regularly, and when next. Your own 1:1 with your manager, the actions you owe and the
 * week ahead sit beside it. Someone with no 1:1s yet gets one job: starting them. Not cycle-bound.
 */
export function OneOnOnesWorkspace() {
  const query = useOneOnOnes();
  if (query.error) return <ContentUnavailable error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <OneOnOnesSkeleton />;
  return <Workspace data={query.data} />;
}

function Workspace({ data }: { data: OneOnOnesDto }) {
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

  // Each fact is said once: the hero is the next meeting, the side panel what isn't already in the main column.
  const heroIsManagerSeries = next !== null && next === data.withManager;

  const main = (
    <div className="space-y-10">
      {data.startWithManager && !hasTeam && !data.withManager ? (
        <StartWithManager me={user?.fullName ?? ""} meId={user?.employeeId ?? null} manager={data.startWithManager.with} defaultCadence={data.defaultCadence} />
      ) : next ? (
        <div data-tour={PERFORMANCE_SPOTS.oneOnOnesNext}>
          <NextUp row={next} isManager={next !== data.withManager} />
        </div>
      ) : null}

      {hasTeam ? (
        <div data-tour={PERFORMANCE_SPOTS.oneOnOnesTeam}>
          <RhythmTable title={t("yourTeam")} count={data.reports.length + data.startWithReports.length}>
            {data.reports.map((row) => <RhythmRow key={row.seriesId} row={row} />)}
            {data.startWithReports.map((option) => (
              <StartRow key={option.with.employeeId} person={option.with} onStart={() => setStarting(option.with)} />
            ))}
          </RhythmTable>
        </div>
      ) : data.withManager && !heroIsManagerSeries ? (
        <RhythmTable title={t("withYourManager")}>
          <RhythmRow row={data.withManager} />
        </RhythmTable>
      ) : null}

      {!data.lineAvailable ? (
        <p className="type-body-secondary text-muted-foreground">{t("yourReportingLineCouldntBe2")}</p>
      ) : null}
      {data.ended.length > 0 ? <EndedLine rows={data.ended} /> : null}
    </div>
  );

  const comingUp = active
    .filter((r) => r.nextMeetingAt && r !== next)
    .sort((a, b) => a.nextMeetingAt!.localeCompare(b.nextMeetingAt!))
    .slice(0, 4);

  const sidebar = (
    <>
      {hasTeam && !heroIsManagerSeries ? (
        <Section title={t("withYourManager")}>
          {data.withManager ? (
            <ManagerCard row={data.withManager} />
          ) : data.startWithManager ? (
            <button
              type="button"
              onClick={() => setStarting(data.startWithManager!.with)}
              className="flex w-full items-center gap-3 rounded-surface border border-dashed border-border px-4 py-3 text-start hover:bg-card"
            >
              <PersonInitials name={data.startWithManager.with.displayName} id={data.startWithManager.with.employeeId} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate type-label text-foreground">{data.startWithManager.with.displayName}</span>
                <span className="block type-meta text-muted-foreground">{t("notMeetingYet")}</span>
              </span>
              <Plus className="size-4 text-muted-foreground" aria-hidden />
            </button>
          ) : (
            <p className="type-body-secondary text-muted-foreground">{t("noManagerInCoreHr")}</p>
          )}
        </Section>
      ) : null}
      <Section
        tour={PERFORMANCE_SPOTS.oneOnOnesActions}
        title={t("actionsYouOwe")}
        action={data.myActions.length > 0 ? <span className="rounded-full bg-inlay px-2 py-0.5 type-meta tabular-nums text-foreground">{data.myActions.length}</span> : undefined}
      >
        <OwedActions actions={data.myActions} />
      </Section>
      {comingUp.length > 0 ? (
        <Section title={t("comingUp")}>
          <ComingUp rows={comingUp} managerSeriesId={data.withManager?.seriesId ?? null} />
        </Section>
      ) : null}
    </>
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
        {data.startWithManager && !hasTeam && !data.withManager ? main : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
            <div className="min-w-0">{main}</div>
            <aside className="grid gap-4 lg:sticky lg:top-bar-6">{sidebar}</aside>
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
 * in, the first lines of the agenda, and what came up since you met in columns under a rule.
 */
function NextUp({ row, isManager }: { row: OneOnOneRowDto; isManager: boolean }) {
  const w = useOneOnOneWords();
  const format = useFormat();
  const t = useTranslations("oneOnOnes.NextUp");
  const series = useOneOnOne(row.seriesId);
  const meeting = series.data?.upcoming ?? null;
  // Real subjects before the starters, so the preview says what this 1:1 is about.
  const agenda = [...(meeting?.agenda ?? [])].sort((a, b) => Number(a.sourceKind === "Starter") - Number(b.sourceKind === "Starter"));
  const suggestions = meeting?.suggestions ?? [];
  const counts = new Map<AgendaSourceKind, number>();
  for (const s of suggestions) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
  const href = `/one-on-ones/${row.seriesId}`;
  const agendaText = useAgendaText();
  const names = series.data ? new Map([[series.data.manager.employeeId, series.data.manager.displayName], [series.data.report.employeeId, series.data.report.displayName]]) : new Map<string, string>();
  const at = w.timeBlock(row.nextMeetingAt!);
  const first = row.with.displayName.trim().split(/\s+/)[0] ?? row.with.displayName;
  const since = [...counts.entries()].map(([kind, count]) => t(`since.${kind}`, { count })).join(", ");

  const columns: NextColumn[] = [
    { key: "agenda", number: row.agendaCount, label: t("onTheAgenda"), here: row.agendaCount > 0,
      when: row.agendaCount > 0 ? undefined : t("nothingYet") },
    { key: "since", number: suggestions.length, label: row.lastMetAt ? t("sinceYouMet", { lastMetAt: shortDay(row.lastMetAt, format.locale) }) : t("readyToDiscuss"),
      when: series.isLoading ? undefined : since || t("nothingNew") },
    { key: "actions", number: row.openActions, label: t("openActions"),
      when: row.overdueActions > 0 ? t("overdueCount", { count: row.overdueActions }) : undefined },
  ];

  return (
    <NextCard
      caret={null}
      eyebrow={t("nextUp")}
      when={`${at.day}, ${at.time}`}
      headline={t.rich("headline", { name: first, howSoon: w.howSoon(row.nextMeetingAt!).toLowerCase(), em })}
      sub={[row.with.jobTitle, isManager ? null : t("yourManager"), w.cadence[row.cadence].toLowerCase()].filter(Boolean).join(", ")}
      action={
        <Button asChild className="h-12 px-[22px] type-label">
          <Link href={href}>{t("open11")} <ArrowRight className="size-4" data-icon="inline-end" /></Link>
        </Button>
      }
      columns={columns}
    >
      {series.isLoading ? (
        <div className="grid gap-2"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-5 w-1/2" /></div>
      ) : agenda.length > 0 ? (
        <ul className="grid gap-2">
          {agenda.slice(0, 3).map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-2.5">
              {item.sourceKind ? <SourceWell kind={item.sourceKind} size="sm" /> : <PersonInitials name={names.get(item.authorEmployeeId)} id={item.authorEmployeeId} size="xs" className="mx-0.5" />}
              <span className={cn("min-w-0 truncate type-body", item.discussed ? "text-muted-foreground line-through" : "text-foreground")}>{agendaText(item)}</span>
            </li>
          ))}
          {agenda.length > 3 ? <li className="ps-3.5 type-meta text-muted-foreground">{t("more", { value: agenda.length - 3 })}</li> : null}
        </ul>
      ) : null}
    </NextCard>
  );
}

// ── Rhythm table ───────────────────────────────────────────────────────────────

const ROW_GRID = "grid grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-4 md:grid-cols-[22rem_minmax(0,1fr)_7.5rem_1rem] md:gap-6";

function RhythmTable({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  const t = useTranslations("oneOnOnes.RhythmTable");
  return (
    <section aria-labelledby={`rhythm-${title}`} className="overflow-hidden rounded-surface bg-card">
      <h2 id={`rhythm-${title}`} className="flex min-h-14 items-center justify-between gap-2 px-5 type-section-title text-foreground">
        {title}
        {count !== undefined ? <span className="type-meta tabular-nums text-muted-foreground">{count}</span> : null}
      </h2>
      <div>
        <div className={cn(ROW_GRID, "h-10 bg-inlay px-5")}>
          <span className="type-meta text-muted-foreground">{t("person")}</span>
          <RhythmScale className="hidden md:block" />
          <span className="type-meta text-muted-foreground">{t("next")}</span>
          <span />
        </div>
        <ul className="divide-y divide-border">{children}</ul>
      </div>
    </section>
  );
}

function RhythmRow({ row }: { row: OneOnOneRowDto }) {
  const w = useOneOnOneWords();
  const t = useTranslations("oneOnOnes.RhythmRow");
  return (
    <li>
      <Link href={`/one-on-ones/${row.seriesId}`} className={cn(ROW_GRID, "group min-h-16 px-5 py-3 hover:bg-inlay/50")}>
        <span className="flex min-w-0 items-center gap-3">
          <PersonInitials name={row.with.displayName} id={row.with.employeeId} />
          <span className="min-w-0">
            <span className="block truncate type-label text-foreground">{row.with.displayName}</span>
            {row.topics.length > 0 ? <TopicLine topics={row.topics} /> : <span className="block truncate type-meta text-muted-foreground">
              {w.cadence[row.cadence]}
              {row.overdueActions > 0 ? (
                <span className="text-destructive"> {t("overdue", { overdueActions: row.overdueActions })}</span>
              ) : row.openActions > 0 ? (
                " " + t("open", { openActions: row.openActions })
              ) : null}
            </span>}
          </span>
        </span>
        <span className="hidden md:block">
          <RhythmStrip beats={row.recent} label={t("n11sWith", { displayName: row.with.displayName })} />
        </span>
        <span>{row.nextMeetingAt ? <TimeBlock iso={row.nextMeetingAt} size="sm" /> : <span className="type-meta text-muted-foreground">{t("notSet")}</span>}</span>
        <ChevronRight className="size-4 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function StartRow({ person, onStart }: { person: OneOnOnePersonDto; onStart: () => void }) {
  const t = useTranslations("oneOnOnes.StartRow");
  return (
    <li className={cn(ROW_GRID, "min-h-16 px-5 py-3")}>
      <span className="flex min-w-0 items-center gap-3">
        <PersonInitials name={person.displayName} id={person.employeeId} className="opacity-70" />
        <span className="min-w-0">
          <span className="block truncate type-label text-foreground">{person.displayName}</span>
          {person.jobTitle ? <span className="block truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
        </span>
      </span>
      <span className="hidden type-meta text-muted-foreground md:block">{t("notMeetingYet")}</span>
      <Button size="sm" variant="ghost" onClick={onStart} className="justify-self-start">
        <Plus className="size-4" data-icon="inline-start" /> {t("start11s")}
      </Button>
      <span />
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

// ── Sidebar ────────────────────────────────────────────────────────────────────

function ManagerCard({ row }: { row: OneOnOneRowDto }) {
  const w = useOneOnOneWords();
  const t = useTranslations("oneOnOnes.ManagerCard");
  return (
    <>
      <Link href={`/one-on-ones/${row.seriesId}`} className="group mt-3 flex items-center gap-3 rounded-surface bg-card px-4 py-3 hover:bg-inlay/60">
        <PersonInitials name={row.with.displayName} id={row.with.employeeId} size="lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate type-label text-foreground">{row.with.displayName}</span>
          <span className="block truncate type-meta text-muted-foreground">
            {row.nextMeetingAt ? `${w.timeBlock(row.nextMeetingAt).day} ${w.timeBlock(row.nextMeetingAt).time}` : t("notScheduled")} · {w.cadence[row.cadence].toLowerCase()}
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground" aria-hidden />
      </Link>
      {row.topics.length > 0 ? (
        <TopicLine topics={row.topics} className="mt-2.5" />
      ) : row.agendaCount > 0 ? (
        <p className="mt-2.5 type-meta text-muted-foreground">{t("onTheAgenda", { agendaCount: row.agendaCount })}</p>
      ) : null}
    </>
  );
}

/** What the caller owes across their 1:1s: ticking one marks it done there and then, with an Undo. */
function OwedActions({ actions }: { actions: OneOnOneOwedActionDto[] }) {
  const format = useFormat();
  const t = useTranslations("oneOnOnes.OwedActions");
  const setDone = useSetOwedActionDone();
  const [ticking, setTicking] = useState<string | null>(null);
  if (actions.length === 0) return <p className="type-body-secondary text-muted-foreground">{t("nothingOpen")}</p>;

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
            <span className="block type-meta text-muted-foreground">{t("n11With", { displayName: action.with.displayName })}</span>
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

/** The 1:1s after the one the hero already shows, soonest first. */
function ComingUp({ rows, managerSeriesId }: { rows: OneOnOneRowDto[]; managerSeriesId: string | null }) {
  const t = useTranslations("oneOnOnes.ComingUp");
  return (
    <ul className="-mx-2.5 grid gap-0.5">
      {rows.map((row) => (
        <li key={row.seriesId}>
          <Link href={`/one-on-ones/${row.seriesId}`} className="flex items-center gap-3 rounded-control px-2.5 py-2 hover:bg-inlay">
            <PersonInitials name={row.with.displayName} id={row.with.employeeId} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate type-label text-foreground">{row.with.displayName}</span>
              {row.seriesId !== managerSeriesId && row.topics.length > 0 ? <TopicLine topics={row.topics} /> : (
                <span className="block type-meta text-muted-foreground">
                  {row.seriesId === managerSeriesId ? t("yourManager") : row.agendaCount > 0 ? t("onTheAgenda", { agendaCount: row.agendaCount }) : t("nothingOnTheAgendaYet")}
                </span>
              )}
            </span>
            <TimeBlock iso={row.nextMeetingAt!} size="sm" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
