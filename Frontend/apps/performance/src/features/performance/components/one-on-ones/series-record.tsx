"use client";

import { SeriesSkeleton } from "./one-on-one-skeletons";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  newClientId,
  type AgendaSourceKind,
  type ObjectiveStatus,
  type OneOnOneActionDto,
  type OneOnOneAgendaItemDto,
  type OneOnOneCadence,
  type OneOnOneGoalDto,
  type OneOnOneMeetingDto,
  type OneOnOnePersonDto,
  type OneOnOneSeriesDto,
  type OneOnOneSuggestionDto,
} from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { DatePicker } from "@repo/ds/components/ui/date-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Input } from "@repo/ds/components/ui/input";
import { Label } from "@repo/ds/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ds/components/ui/select";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { AsyncButton, PageContainer, Said, StateWord, useBreadcrumbLabel, type BarTone } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, GoalLine, GoalMonths, PersonInitials } from "@repo/performance-ui";
import { CalendarCheck, Check, ChevronDown, EyeOff, History, PencilLine, Plus } from "@repo/ds/icons";
import { useOneOnOne, useOneOnOneCommands } from "../../api/use-conversations";
import { useLanding } from "@/lib/use-landing";
import { ContentUnavailable } from "../content-unavailable";
import { GoalState } from "../objective-record/goal-state";
import { useObjectiveRecord } from "../objective-record/use-objective-record";
import { useObjectiveProgress } from "../../api/use-performance";
import { appHref, dayMonth, daysBetween, firstName, fullDay } from "../year/year-words";
import { CalendarLink } from "./calendar-link";
import { PaceBar, SourceWell } from "./one-on-one-parts";
import { NotesEditor } from "./notes-editor";
import { CADENCES, TIME_SLOTS, localDate, localTime, toInstant, useAgendaText, useOneOnOneWords } from "./one-on-one-lib";
import { useRecentRecord } from "@repo/api/react";

const BAR: Record<ObjectiveStatus, BarTone> = { OnTrack: "ok", AtRisk: "warn", OffTrack: "bad" };

/** The cards around the agenda. */
const CARD = "grid content-start rounded-surface bg-card p-surface";

/** A topic on the agenda: an item already on it, or a suggestion from the year that a note puts there (D-66). */
type Entry =
  | { key: string; kind: "item"; item: OneOnOneAgendaItemDto }
  | { key: string; kind: "suggestion"; suggestion: OneOnOneSuggestionDto };

/** Items and suggestions about the same source share a key, so writing on a suggestion keeps its place open. */
const sourceKey = (kind: string, id: string) => `${kind}:${id}`;
const keyOf = (item: OneOnOneAgendaItemDto) =>
  item.sourceKind && item.sourceKind !== "Starter" && item.sourceId ? sourceKey(item.sourceKind, item.sourceId) : item.id;
const kindOf = (entry: Entry): AgendaSourceKind | null => (entry.kind === "item" ? entry.item.sourceKind : entry.suggestion.kind);
const sourceOf = (entry: Entry) => (entry.kind === "item" ? entry.item.sourceId : entry.suggestion.sourceId);

/** What needs talking about first comes first: goals in trouble, late actions, requests, what people added, then feedback and praise. */
const RANK: Record<string, number> = { Objective: 0, Action: 1, UpdateRequest: 2, typed: 3, Starter: 3, Feedback: 4, Praise: 5 };

/**
 * The agenda in the order it's talked through, with feedback about a goal folded under that goal, and the starter
 * questions apart (offered as suggestions once the pair has met).
 */
function arrange(meeting: OneOnOneMeetingDto, first: boolean) {
  const all: Entry[] = [
    // Open tasks have their own card, so they aren't topics too.
    ...meeting.suggestions.filter((s) => s.kind !== "Action").map((s): Entry => ({ key: sourceKey(s.kind, s.sourceId), kind: "suggestion", suggestion: s })),
    ...meeting.agenda.map((item): Entry => ({ key: keyOf(item), kind: "item", item })),
  ];
  const goals = new Set(all.filter((e) => kindOf(e) === "Objective").map(sourceOf));
  const underGoal = (e: Entry) => e.kind === "suggestion" && e.suggestion.kind === "Feedback" && !!e.suggestion.goalId && goals.has(e.suggestion.goalId);
  const starter = (e: Entry) => !first && e.kind === "item" && e.item.sourceKind === "Starter" && !e.item.discussed;
  const topics = all.filter((e) => !underGoal(e) && !starter(e))
    .map((e, i) => ({ e, i, r: RANK[kindOf(e) ?? "typed"] ?? 3 }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(({ e }) => e);
  const feedback = (goalId: string) =>
    all.filter(underGoal).map((e) => (e as Extract<Entry, { kind: "suggestion" }>).suggestion).filter((s) => s.goalId === goalId);
  return { topics, starters: all.filter(starter) as Extract<Entry, { kind: "item" }>[], feedback };
}

/**
 * A 1:1 where the meeting is the page (D-66): the agenda leads with what needs talking about, a goal in trouble open with
 * its line, the person's own words and its next step, where what they agree becomes a task; a note on a topic marks it
 * talked about and the rest carries to the next meeting (D-64). Under it, their last 1:1s as one thread, each with what is
 * still open from it; beside it the report's other goals and a private note (B-832).
 */
export function SeriesRecord({ seriesId }: { seriesId: string }) {
  const query = useOneOnOne(seriesId);
  if (query.error) return <ContentUnavailable list="oneOnOnes" error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <SeriesSkeleton />;
  return <MeetingPage series={query.data} />;
}

function MeetingPage({ series }: { series: OneOnOneSeriesDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const w = useOneOnOneWords();
  const locale = useLocale();
  // A notification about an action assigned to you lands on it.
  useLanding("action", true);
  const [moving, setMoving] = useState(false);
  const commands = useOneOnOneCommands(series.id);
  const isManager = series.viewerRole === "Manager";
  const other = isManager ? series.report : series.manager;
  const me = isManager ? series.manager : series.report;
  useBreadcrumbLabel(series.id, other.displayName);
  useRecentRecord("performance", { label: t("title", { name: firstName(other.displayName) }), kind: "One-on-one", href: `/performance/one-on-ones/${series.id}` });
  const upcoming = series.ended ? null : series.upcoming;
  const onAgenda = new Set(upcoming ? arrange(upcoming, series.first).topics.filter((e) => kindOf(e) === "Objective").map(sourceOf) : []);

  return (
    <PageContainer width="wide">
      <div className="grid gap-5">
        <header className="flex flex-wrap items-end gap-4 pt-2">
          <AvatarStack names={[me.displayName, other.displayName]} ids={[me.employeeId, other.employeeId]} size="xl" className={series.ended ? "opacity-80" : undefined} />
          <div className="grid min-w-0 gap-1">
            <h1 className="type-page-title text-foreground">{t("title", { name: firstName(other.displayName) })}</h1>
            <p className="text-foreground">
              {series.ended
                ? t(series.endReason === "PersonInactive" ? "endedLeft" : "endedLine", { day: series.endedAt ? fullDay(series.endedAt, locale) : "" })
                : upcoming
                  ? <MeetingWhen meeting={upcoming} first={series.first} cadence={w.cadence[series.cadence]} />
                  : null}
            </p>
          </div>
          {upcoming ? (
            <div className="ms-auto flex items-center gap-2">
              <CalendarLink trigger={
                <Button variant="ghost"><CalendarCheck className="size-4 text-success" data-icon="inline-start" />{t("inBothCalendars")}</Button>
              } />
              {series.can.write ? <Button variant="outline" onClick={() => setMoving(true)}>{t("moveIt")}</Button> : null}
            </div>
          ) : null}
        </header>

        {upcoming ? <Agenda series={series} meeting={upcoming} me={me} other={other} /> : null}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <LastTimes series={series} />
          <div className="grid gap-5 lg:grid-rows-[auto_1fr] [&:only-child]:col-span-full">
            <GoalsBeside series={series} other={other} skip={onAgenda} />
            <AboutThem series={series} other={other} />
            {upcoming ? <PrivateNote series={series} meeting={upcoming} /> : null}
          </div>
        </div>
      </div>
      {moving && upcoming ? (
        <MoveDialog
          meeting={upcoming}
          cadence={series.cadence}
          pending={commands.reschedule.isLoading || commands.changeCadence.isLoading}
          onClose={() => setMoving(false)}
          onSave={async (scheduledAt, cadence) => {
            if (cadence !== series.cadence) await commands.changeCadence.mutateAsync({ cadence, expectedVersion: series.version });
            if (scheduledAt !== new Date(upcoming.scheduledAt).toISOString())
              await commands.reschedule.mutateAsync({ meetingId: upcoming.id, scheduledAt, expectedVersion: upcoming.version });
            setMoving(false);
          }}
        />
      ) : null}
    </PageContainer>
  );
}

/** "Today, 10 Nov, 11:00 to 11:30, every two weeks", or a first meeting's day with "your first". */
function MeetingWhen({ meeting, first, cadence }: { meeting: OneOnOneMeetingDto; first: boolean; cadence: string }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const start = new Date(meeting.scheduledAt);
  const end = new Date(start.getTime() + 30 * 60_000);
  const time = (at: Date) => at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const today = new Date();
  const days = daysBetween(localDate(today), localDate(start));
  const day = days === 0 ? t("todayDay", { day: dayMonth(meeting.scheduledAt, locale) })
    : days === 1 ? t("tomorrowDay", { day: dayMonth(meeting.scheduledAt, locale) })
    : fullDay(meeting.scheduledAt, locale);
  return <>{t(first ? "whenFirst" : "when", { day, start: time(start), end: time(end), cadence: cadence.toLowerCase() })}</>;
}

// ── The agenda ─────────────────────────────────────────────────────────────────

function Agenda({ series, meeting, me, other }: {
  series: OneOnOneSeriesDto;
  meeting: OneOnOneMeetingDto;
  me: OneOnOnePersonDto;
  other: OneOnOnePersonDto;
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const text = useAgendaText();
  const commands = useOneOnOneCommands(series.id);
  const { topics, starters, feedback } = arrange(meeting, series.first);
  // Starters raised in this sitting become topics until a note keeps them there.
  const [raised, setRaised] = useState<string[]>([]);
  const shown = [...topics, ...starters.filter((s) => raised.includes(s.key))];
  const offered = starters.filter((s) => !raised.includes(s.key));
  // The first topic in trouble opens by itself: it's why the meeting is worth having.
  const lead = shown[0] && kindOf(shown[0]) === "Objective" ? shown[0].key : null;
  // This meeting's tasks sit under the goal they were agreed for; one carried over stays with the 1:1 it's from.
  const added = meeting.actions.filter((a) => !a.carriedOver);
  const goalsShown = new Set(shown.filter((e) => kindOf(e) === "Objective").map(sourceOf));
  const tasksOf = (entry: Entry) => (kindOf(entry) === "Objective" ? added.filter((a) => a.objectiveId === sourceOf(entry)) : []);
  const loose = added.filter((a) => !a.objectiveId || !goalsShown.has(a.objectiveId));
  // A notification about a task opens the goal it's under.
  const [open, setOpen] = useState<string | null>(() => shown.find((e) => tasksOf(e).some((a) => window.location.hash === `#action-${a.id}`))?.key ?? lead);
  const [adding, setAdding] = useState(false);
  const writable = series.can.write && meeting.notesWritable;

  return (
    <section className="grid rounded-surface bg-card px-6 pt-5 pb-4" aria-labelledby="agenda-title">
      <h2 id="agenda-title" className="mb-1 type-section-title text-foreground">{t("agenda")}</h2>

      {shown.length === 0 && offered.length === 0 && !adding ? (
        <p className="py-3 type-body text-muted-foreground">{t("nothingOnIt")}</p>
      ) : null}
      <div className="grid">
        {shown.map((entry) => (
          <Topic
            key={entry.key}
            entry={entry}
            open={open === entry.key}
            onToggle={() => setOpen(open === entry.key ? null : entry.key)}
            series={series}
            meeting={meeting}
            me={me}
            other={other}
            writable={writable}
            feedback={kindOf(entry) === "Objective" ? feedback(sourceOf(entry) ?? "") : []}
            tasks={tasksOf(entry)}
          />
        ))}
      </div>
      {loose.length > 0 ? (
        <div className="grid border-t border-border py-3">
          <h3 className="type-label text-foreground">{t("newTasks")}</h3>
          {loose.map((action) => <TaskRow key={action.id} action={action} series={series} />)}
        </div>
      ) : null}
      {series.can.write ? (
        <AddTopic
          adding={adding}
          onStart={() => setAdding(true)}
          onAdd={(value) => commands.addAgendaItem.mutate({ meetingId: meeting.id, request: { id: newClientId(), text: value } })}
          onClose={() => setAdding(false)}
          suggestions={offered.map((o) => ({ key: o.key, text: text(o.item) }))}
          onPick={(key) => { setRaised([...raised, key]); setOpen(key); setAdding(false); }}
        />
      ) : null}
    </section>
  );
}

function Topic({ entry, open, onToggle, series, meeting, me, other, writable, feedback, tasks }: {
  entry: Entry;
  open: boolean;
  onToggle: () => void;
  series: OneOnOneSeriesDto;
  meeting: OneOnOneMeetingDto;
  me: OneOnOnePersonDto;
  other: OneOnOnePersonDto;
  writable: boolean;
  feedback: OneOnOneSuggestionDto[];
  /** What was agreed for this goal at this meeting. */
  tasks: OneOnOneActionDto[];
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const commands = useOneOnOneCommands(series.id);
  const item = entry.kind === "item" ? entry.item : null;
  const suggestion = entry.kind === "suggestion" ? entry.suggestion : null;
  const kind = kindOf(entry);
  const goal = kind === "Objective" ? series.context?.goals.find((g) => g.id === sourceOf(entry)) : undefined;
  const revisionOf = (dto: OneOnOneSeriesDto, key: string) => {
    const saved = [dto.upcoming, ...dto.past].find((m) => m?.id === meeting.id);
    return saved?.agenda.find((i) => keyOf(i) === key)?.noteRevision ?? 0;
  };
  const save = async (value: string, expectedRevision: number) => {
    if (item) return revisionOf(await commands.setAgendaNote.mutateAsync({ meetingId: meeting.id, itemId: item.id, text: value, expectedRevision }), entry.key);
    if (!suggestion || !value.trim()) return 0;
    return revisionOf(await commands.addAgendaItem.mutateAsync({
      meetingId: meeting.id, request: { id: newClientId(), sourceKind: suggestion.kind, sourceId: suggestion.sourceId, note: value },
    }), entry.key);
  };
  const nameOf = (id: string | null | undefined) =>
    id === series.manager.employeeId ? series.manager.displayName : id === series.report.employeeId ? series.report.displayName : null;
  const status = goal?.status ?? suggestion?.status ?? null;
  // The note is optional: a quiet button until one is written.
  const [noting, setNoting] = useState(false);
  const showNote = noting || Boolean(item?.note);
  const [tasking, setTasking] = useState(false);
  const steps = useSteps(goal);
  const step = steps.find((s) => !s.isCompleted);

  return (
    <div className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn("group grid w-full items-center gap-3.5 py-3.5 text-start", goal ? "grid-cols-[minmax(0,1fr)_auto_18px]" : "grid-cols-[36px_minmax(0,1fr)_auto_18px]")}
      >
        {goal ? null : <TopicWell entry={entry} status={status} person={item && !item.sourceKind ? item.authorEmployeeId : null} name={nameOf} />}
        <span className={cn("min-w-0 text-foreground", kind === "Objective" ? "type-narrative text-[1.1875rem] leading-snug" : "type-body")}>
          <TopicTitle entry={entry} series={series} me={me} />
        </span>
        <span className="flex items-center gap-3">
          {kind === "Objective" && status ? <GoalState status={status} since={null} /> : null}
          {item?.carriedFromAt && !item.discussed ? (
            <History className="size-4 text-muted-foreground" aria-label={t("carriedFrom", { day: dayMonth(item.carriedFromAt, locale) })} />
          ) : null}
          {item?.discussed ? (
            <span className="inline-flex items-center gap-1 type-meta-strong text-success">
              <Check className="size-3.5" aria-hidden />{t("noted")}
            </span>
          ) : null}
        </span>
        <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className={cn("grid animate-in gap-5 pb-5 fade-in-0 slide-in-from-top-1", goal ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : "ps-[50px]")}>
          <div className="grid content-start gap-4 empty:hidden">
            {goal ? <GoalProgress goal={goal} /> : null}
            <Voices
              voices={[
                ...(goal?.lastNote ? [{ id: series.report.employeeId, name: series.report.displayName, short: firstName(series.report.displayName), at: goal.lastNoteAt, text: goal.lastNote }] : []),
                ...feedback.filter((f) => f.note).map((f) => ({ id: f.by, name: nameFrom(f.label), at: f.at, text: f.note! })),
                ...(suggestion && (suggestion.kind === "Praise" || suggestion.kind === "Feedback") && suggestion.note
                  ? [{ id: suggestion.by, name: nameOf(suggestion.by) ?? nameFrom(suggestion.label), at: suggestion.at, text: suggestion.note }] : []),
              ]}
            />
            {showNote ? (
              <div className="rounded-control bg-background px-3.5 py-1.5">
                <NotesEditor
                  id={`note-${meeting.id}-${entry.key}`}
                  label={t("notesBoth")}
                  text={item?.note ?? ""}
                  revision={item?.noteRevision ?? 0}
                  writable={writable}
                  reading
                  compact
                  save={save}
                  autoFocus={noting && !item?.note}
                />
              </div>
            ) : null}
          </div>
          {goal || writable ? (
            <div className={cn("grid content-start gap-3", goal && "gap-5 rounded-inset bg-inlay p-5")}>
              {goal ? <Steps steps={steps} title={series.viewerRole === "Report" ? t("yourSteps") : t("theirSteps", { name: firstName(series.report.displayName) })} /> : null}
              {tasks.length > 0 ? (
                <div className={cn("grid gap-3.5", goal && steps.length > 0 && "border-t border-border pt-4")}>
                  {goal && steps.length > 0 ? <h4 className="type-label text-foreground">{t("actions")}</h4> : null}
                  {tasks.map((task) => <TaskRow key={task.id} action={task} series={series} narrow />)}
                </div>
              ) : null}
              {writable && meeting.state === "Upcoming" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <ActionFrom series={series} me={me} other={other} objectiveId={goal?.id ?? null} open={tasking} onOpen={setTasking} due={step?.dueDate} />
                  {!showNote && !tasking ? (
                    <Button size="sm" variant={goal ? "outline" : "ghost"} onClick={() => setNoting(true)}>
                      <PencilLine className="size-3.5" data-icon="inline-start" />{t("addNote")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The steps the goal was split into in the plan, in order. */
function useSteps(goal: OneOnOneGoalDto | undefined) {
  const progress = useObjectiveProgress(goal?.cycleId ?? null, goal?.id ?? null).data;
  return [...(progress?.milestones ?? [])].sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"));
}

/** The goal's steps: what's done, the next one in bold, and what comes after, each with its day. */
function Steps({ steps, title }: { steps: ReturnType<typeof useSteps>; title: string }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  if (steps.length === 0) return <h3 className="type-label text-foreground">{t("actions")}</h3>;
  const next = steps.find((step) => !step.isCompleted);
  return (
    <div className="grid gap-2.5">
      <h3 className="type-section-title text-foreground">{title}</h3>
      <ol className="grid gap-2.5">
        {steps.map((step) => {
          const late = !step.isCompleted && step.dueDate ? daysBetween(step.dueDate, localDate(new Date())) : 0;
          return (
            <li key={step.id} aria-current={step === next ? "step" : undefined} className="grid min-h-6 grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2.5">
              <span aria-hidden className={cn("grid size-[18px] place-items-center rounded-full",
                step.isCompleted ? "bg-success text-background" : step === next ? "border-2 border-primary" : "border-2 border-foreground/25")}>
                {step.isCompleted ? <Check className="size-3" /> : null}
              </span>
              <span className={cn("text-foreground", step === next ? "type-label" : "type-body")}>{step.title}</span>
              <span className={cn("tabular-nums", late > 0 ? "type-control-strong text-destructive" : step === next ? "type-label text-foreground" : "type-body text-foreground")}>
                {step.isCompleted ? t("stepDone") : late > 0 ? t("daysLate", { count: late }) : step.dueDate ? dayMonth(step.dueDate, locale) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** "Feedback from Ines Mejri about …" → "Ines Mejri": the server label leads with the author. */
const nameFrom = (label: string) => label.replace(/^\S+ from /, "").replace(/ (about|for) .*$/, "");

/** Who or what a topic is about, as its well: a person's face for what they owe or wrote, else the source's glyph. */
function TopicWell({ entry, status, person, name }: {
  entry: Entry;
  status: ObjectiveStatus | null;
  person: string | null | undefined;
  name: (id: string | null | undefined) => string | null;
}) {
  const kind = kindOf(entry);
  if (person && name(person)) {
    return <span className="grid size-9 place-items-center"><PersonInitials name={name(person)} id={person} size="sm" /></span>;
  }
  if (!kind) {
    return (
      <span aria-hidden className="grid size-9 place-items-center rounded-control border border-border bg-inlay text-muted-foreground">
        <PencilLine className="size-4" />
      </span>
    );
  }
  return <SourceWell kind={kind} status={status} />;
}

/** A goal's title reads in the serif, words a person wrote (D-47). */
const goalWords = (chunks: ReactNode) => <span className="type-narrative">{chunks}</span>;

function TopicTitle({ entry, series, me }: { entry: Entry; series: OneOnOneSeriesDto; me: OneOnOnePersonDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const text = useAgendaText();
  if (entry.kind === "item") {
    const goal = entry.item.sourceKind === "Objective" ? series.context?.goals.find((g) => g.id === entry.item.sourceId) : undefined;
    return <>{goal?.title ?? text(entry.item)}</>;
  }
  const s = entry.suggestion;
  if (s.kind === "UpdateRequest" && s.goalTitle) {
    // Whose request it is, in the reader's words (B-425).
    const asker = s.by === series.manager.employeeId ? series.manager : s.by === series.report.employeeId ? series.report : null;
    return s.by === me.employeeId || !asker
      ? t.rich("yourRequestOn", { title: s.goalTitle, goal: goalWords })
      : t.rich("theirRequestOn", { name: firstName(asker.displayName), title: s.goalTitle, goal: goalWords });
  }
  return <>{s.label}</>;
}

/** The goal's year as its line against the pace, and the figure beside it. */
export function GoalProgress({ goal }: { goal: OneOnOneGoalDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const query = useObjectiveProgress(goal.cycleId, goal.id);
  const progress = query.data;
  const today = localDate(new Date());
  const updates = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  // The figure is the line's last point, so the two never disagree.
  const percent = updates.at(-1)?.resultingProgress ?? goal.percent ?? 0;
  if (query.isLoading) return <Skeleton className="h-24 rounded-control" />;
  return (
    <div className="flex items-end gap-6">
      <div className="min-w-0 flex-1">
        {progress ? (
          <>
            <GoalLine start={goal.startDate} end={goal.endDate} today={today} updates={updates}
              milestones={progress.milestones?.length ? progress.milestones : undefined} status={goal.status} height={72} />
            <GoalMonths start={goal.startDate} end={goal.endDate} />
          </>
        ) : (
          <div className="pb-6"><PaceBar value={percent} pace={goal.pace} tone={goal.status ? BAR[goal.status] : "muted"} label={goal.title} /></div>
        )}
      </div>
      <div className="grid justify-items-end gap-1 pb-6">
        <span className="type-metric-md tabular-nums text-foreground">{Math.round(percent)}%</span>
        <span className="type-body-secondary tabular-nums text-foreground">{t("shouldBe", { pace: Math.round(goal.pace) })}</span>
      </div>
    </div>
  );
}

/** What people said about a topic, each in their own words with their face. */
function Voices({ voices }: { voices: { id: string | null; name: string | null; short?: string; at: string | null | undefined; text: string }[] }) {
  const locale = useLocale();
  if (voices.length === 0) return null;
  return (
    <div className="grid gap-3.5 rounded-inset bg-inlay px-[18px] py-4">
      {voices.map((v, i) => (
        <div key={i} className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-3">
          <PersonInitials name={v.name} id={v.id} size="sm" />
          <div className="grid min-w-0 gap-0.5">
            <span className="type-body-secondary text-foreground">
              <b className="type-control-strong">{v.short ?? v.name}</b>{v.at ? ` ${dayMonth(v.at, locale)}` : ""}
            </span>
            <Said>{v.text}</Said>
          </div>
        </div>
      ))}
    </div>
  );
}

/** "Add a task" under an open topic: written in place, for the other person unless switched to you, with an optional day. */
function ActionFrom({ series, me, other, objectiveId, open, onOpen: setOpen, due: stepDue }: {
  series: OneOnOneSeriesDto;
  me: OneOnOnePersonDto;
  other: OneOnOnePersonDto;
  objectiveId: string | null;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** The goal's next step's day, offered as the task's. */
  due?: string | null;
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const commands = useOneOnOneCommands(series.id);
  const [ownerId, setOwnerId] = useState(other.employeeId);
  const [text, setText] = useState("");
  const [picked, setDue] = useState<string | null>(null);
  const due = picked ?? (stepDue && stepDue >= localDate(new Date()) ? stepDue : "");
  const owner = ownerId === me.employeeId ? me : other;
  const saving = commands.addAction.isLoading;
  const add = async () => {
    if (!text.trim() || saving) return;
    try {
      await commands.addAction.mutateAsync({ id: newClientId(), text: text.trim(), ownerEmployeeId: owner.employeeId, dueDate: due || null, objectiveId });
    } catch {
      return; // The failure is already told; what was typed stays.
    }
    setOpen(false);
    setText("");
    setDue(null);
    setOwnerId(other.employeeId);
  };
  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" data-icon="inline-start" />{t("addTask")}
      </Button>
    );
  }
  return (
    <div className="grid w-full max-w-md gap-2.5">
      <Input
        autoFocus
        aria-label={t("addTask")}
        placeholder={owner === me ? t("whatYouWillDo") : t("whatTheyWillDo", { name: firstName(owner.displayName) })}
        value={text}
        maxLength={200}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); void add(); }
          if (event.key === "Escape") setOpen(false);
        }}
        className="h-9 w-full bg-card"
      />
      <div className="flex items-center gap-2">
        <Select value={ownerId} onValueChange={setOwnerId}>
          <SelectTrigger size="sm" aria-label={t("whose")} className="h-9 w-auto gap-1.5 bg-card ps-1.5 pe-2 type-control">
            <PersonInitials name={owner.displayName} id={owner.employeeId} size="xs" className="size-5 text-[0.5625rem]" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={other.employeeId}>{firstName(other.displayName)}</SelectItem>
            <SelectItem value={me.employeeId}>{t("you")}</SelectItem>
          </SelectContent>
        </Select>
        <DatePicker value={due} onChange={setDue} min={localDate(new Date())} placeholder={t("byWhen")} className="h-9 min-w-0 flex-1 bg-card" />
      </div>
      <div className="flex items-center gap-2">
        <AsyncButton size="sm" onClick={() => void add()} pending={saving} disabled={!text.trim()}>{t("add")}</AsyncButton>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
      </div>
    </div>
  );
}

/** The list's last line: "Add a topic", opening to a field with the starter questions offered under it. */
function AddTopic({ adding, onStart, onAdd, onClose, suggestions, onPick }: {
  adding: boolean;
  onStart: () => void;
  onAdd: (text: string) => void;
  onClose: () => void;
  suggestions: { key: string; text: string }[];
  onPick: (key: string) => void;
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const [draft, setDraft] = useState("");
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft("");
  };
  const well = (
    <span aria-hidden className="grid size-9 place-items-center rounded-control border border-dashed border-border text-muted-foreground">
      <Plus className="size-4" />
    </span>
  );
  if (!adding) {
    return (
      <button type="button" onClick={onStart}
        className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-3.5 border-t border-border py-3 text-start type-body text-foreground hover:underline">
        {well}{t("addTopic")}
      </button>
    );
  }
  return (
    <div className="grid gap-2.5 border-t border-border py-3">
      <div className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-3.5">
        {well}
        <Input
          autoFocus
          aria-label={t("addTopic")}
          placeholder={t("addTopic")}
          value={draft}
          maxLength={200}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => { if (!draft.trim()) onClose(); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); submit(); }
            if (event.key === "Escape") onClose();
          }}
          className="h-9"
        />
      </div>
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2 ps-[50px]">
          {suggestions.map((s) => (
            <button
              key={s.key}
              type="button"
              // Before the field's blur closes the line.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(s.key)}
              className="inline-flex h-8 items-center rounded-control-sm border border-border bg-inlay px-3 type-control text-foreground transition-colors hover:border-muted-foreground"
            >
              {s.text}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** One task: tick it done (or untick a slip), whose it is, what, and when it's due (red once late). */
function TaskRow({ action, series, narrow = false }: {
  action: OneOnOneActionDto;
  series: OneOnOneSeriesDto;
  /** Beside a goal: the task on its own line, whose it is and the day under it, on the steps' columns. */
  narrow?: boolean;
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const commands = useOneOnOneCommands(series.id);
  const nameOf = (id: string) => (id === series.manager.employeeId ? series.manager.displayName : series.report.displayName);
  const late = !action.done && action.dueDate ? daysBetween(action.dueDate, localDate(new Date())) : 0;
  const box = (
    <button
      type="button"
      role="checkbox"
      aria-checked={action.done}
      disabled={!series.can.write || series.ended || commands.setActionDone.isLoading}
      aria-label={action.text}
      onClick={() => commands.setActionDone.mutate({ actionId: action.id, done: !action.done })}
      className={cn("group/box grid size-[18px] place-items-center rounded-[5px] border-[1.5px] transition-colors", narrow && "mt-0.5",
        action.done ? "border-success bg-success text-background" : "border-muted-foreground hover:border-success hover:text-success")}
    >
      <Check className={cn("size-3", !action.done && "opacity-0 group-hover/box:opacity-100")} aria-hidden />
    </button>
  );
  const face = <PersonInitials name={nameOf(action.ownerEmployeeId)} id={action.ownerEmployeeId} size="xs" />;
  const words = <span className={cn("type-body", narrow && "text-balance", action.done ? "text-muted-foreground line-through" : "text-foreground")}>{action.text}</span>;
  const day = action.done ? null : late > 0 ? (
    <span className="type-control-strong text-destructive">{t("daysLate", { count: late })}</span>
  ) : action.dueDate ? (
    <span className={cn("tabular-nums text-foreground", narrow ? "type-body" : "type-body-secondary")}>
      {narrow ? dayMonth(action.dueDate, locale) : t("dueOn", { day: dayMonth(action.dueDate, locale) })}
    </span>
  ) : null;
  if (narrow) {
    return (
      <div id={`action-${action.id}`} className="grid scroll-mt-24 animate-in grid-cols-[18px_minmax(0,1fr)] items-start gap-2.5 fade-in-0">
        {box}
        <div className="grid gap-2">
          {words}
          <div className="flex items-center gap-2">
            {face}
            <span className="type-body text-foreground">{firstName(nameOf(action.ownerEmployeeId))}</span>
            <span className="ms-auto">{day}</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div id={`action-${action.id}`} className="grid scroll-mt-24 animate-in grid-cols-[18px_24px_minmax(0,1fr)_auto] items-center gap-3 py-2 fade-in-0">
      {box}{face}{words}{day}
    </div>
  );
}

// ── Past meetings ──────────────────────────────────────────────────────────────

/**
 * Their last 1:1s as one thread, newest first: what was talked about, what was written down, and under each the tasks
 * agreed there that are still open. Meetings with nothing to show wait behind "Show all".
 */
function LastTimes({ series }: { series: OneOnOneSeriesDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const text = useAgendaText();
  const [all, setAll] = useState(false);
  const meetings = series.past;
  if (meetings.length === 0) return null;
  const noted = (meeting: OneOnOneMeetingDto) => meeting.agenda.filter((item) => item.discussed);
  const carried = (series.upcoming?.actions ?? []).filter((a) => a.carriedOver);
  // One ticked today stays in place, so a slip can be unticked.
  const doneToday = (a: OneOnOneActionDto) => a.doneAt !== null && localDate(new Date(a.doneAt)) === localDate(new Date());
  const open = (meeting: OneOnOneMeetingDto) => [
    ...carried.filter((a) => a.createdInMeetingId === meeting.id && !a.done),
    ...meeting.actions.filter((a) => a.createdInMeetingId === meeting.id && a.done && doneToday(a)),
  ];
  const told = meetings.filter((m) => noted(m).length > 0);
  const shown = all ? meetings : meetings.filter((m) => open(m).length > 0 || (told.includes(m) && told.indexOf(m) < 4));
  return (
    <section className={cn(CARD, "gap-3")} aria-labelledby="past-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="past-title" className="type-section-title text-foreground">{t("lastTimes")}</h2>
        {!all && meetings.length > shown.length ? (
          <Button size="sm" variant="ghost" className="-me-3" onClick={() => setAll(true)}>{t("showAll", { count: meetings.length })}</Button>
        ) : null}
      </div>
      <ol className="grid">
        {shown.map((meeting) => (
          <li key={meeting.id} className="grid gap-x-6 gap-y-1 border-t border-border py-4 first:border-t-0 first:pt-1 last:pb-0 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
            <span className="type-label tabular-nums text-foreground sm:pt-0.5">{dayMonth(meeting.scheduledAt, locale)}</span>
            <div className="grid gap-3">
              {noted(meeting).length === 0 && open(meeting).length === 0 ? (
                <span className="type-body text-foreground">{t(meeting.state === "NotHeld" ? "notHeld" : "nothingNoted")}</span>
              ) : null}
              {noted(meeting).map((item) => (
                <div key={item.id} className="grid gap-0.5">
                  <span className="type-narrative text-foreground">{text(item)}</span>
                  {item.note ? <span className="type-body text-foreground">{item.note}</span> : null}
                </div>
              ))}
              {open(meeting).length > 0 ? (
                <div className="grid rounded-inset bg-inlay px-4 py-1.5">
                  {open(meeting).map((action) => <TaskRow key={action.id} action={action} series={series} />)}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── Beside the meeting ─────────────────────────────────────────────────────────

/** The report's goals not already on the agenda, each with where it stands. */
function GoalsBeside({ series, other, skip }: { series: OneOnOneSeriesDto; other: OneOnOnePersonDto; skip: Set<string | null> }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const context = series.context;
  const mine = series.viewerRole === "Report";
  const all = context?.goals ?? [];
  const goals = all.filter((g) => !skip.has(g.id));
  if (all.length > 0 && goals.length === 0) return null;
  const others = goals.length < all.length;
  const title = mine ? t(others ? "yourOtherGoals" : "yourGoals") : t(others ? "theirOtherGoals" : "theirGoals", { name: firstName(other.displayName) });
  return (
    <section className={cn(CARD, "gap-5")}>
      <h2 className="type-section-title text-foreground">{title}</h2>
      {goals.length === 0 ? (
        <span className="type-body text-muted-foreground">
          {context?.planDue ? t("noPlanDue", { day: dayMonth(context.planDue, locale) }) : t("noPlan")}
        </span>
      ) : (
        goals.map((goal) => <GoalBeside key={goal.id} goal={goal} running={context?.planApproved ?? false} />)
      )}
    </section>
  );
}

function GoalBeside({ goal, running }: { goal: OneOnOneGoalDto; running: boolean }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const record = useObjectiveRecord();
  const progress = useObjectiveProgress(goal.cycleId, goal.id);
  // The goal's own percentage only exists when it's measured in percent; every other measure is worked out from its updates.
  const percent = progress.data?.derivedProgress ?? goal.percent;
  return (
    <button type="button" className="group grid gap-2 text-start" onClick={() => record.open({ cycleId: goal.cycleId, objectiveId: goal.id })}>
      <span className="flex items-baseline justify-between gap-4">
        <span className="type-body text-foreground group-hover:underline">{goal.title}</span>
        {running && percent != null ? <span className="type-label tabular-nums text-foreground">{Math.round(percent)}%</span> : null}
      </span>
      {running ? (
        <>
          <span className="flex h-3 items-center">
            {percent != null ? <PaceBar value={percent} pace={goal.pace} tone={goal.status ? BAR[goal.status] : "muted"} label={goal.title} />
              : progress.isLoading ? <Skeleton className="h-1.5 flex-1" /> : null}
          </span>
          {goal.status ? <GoalState status={goal.status} /> : <StateWord tone="muted">{t("noUpdate")}</StateWord>}
        </>
      ) : null}
    </button>
  );
}

/** For a first 1:1, who the person is. */
function AboutThem({ series, other }: { series: OneOnOneSeriesDto; other: OneOnOnePersonDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  if (!series.first || series.viewerRole !== "Manager") return null;
  const context = series.context;
  const props: [string, string | null][] = [
    [t("joined"), context?.joinedOn ? fullDay(context.joinedOn, locale) : null],
    [t("job"), series.report.jobTitle],
    [t("unit"), context?.unit ?? null],
  ];
  return (
    <section className={cn(CARD, "gap-3")}>
      <h2 className="type-section-title text-foreground">{t("about", { name: firstName(other.displayName) })}</h2>
      <dl className="grid gap-2">
        {props.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 type-body">
            <dt className="text-foreground">{k}</dt>
            <dd className="text-end font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PrivateNote({ series, meeting }: { series: OneOnOneSeriesDto; meeting: OneOnOneMeetingDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const commands = useOneOnOneCommands(series.id);
  return (
    <section className={cn(CARD, "gap-3")}>
      <h2 className="flex items-center gap-2 type-section-title text-foreground">
        <EyeOff className="size-4" aria-hidden />{t("onlyYou")}
      </h2>
      <div className="rounded-control bg-inlay px-3.5 py-1.5">
        <NotesEditor
          id={`private-${meeting.id}`}
          label={t("privateNotes")}
          isPrivate
          compact
          text={meeting.privateNote.text}
          revision={meeting.privateNote.revision}
          writable={meeting.notesWritable && series.can.write}
          save={async (text, expectedRevision) => {
            const saved = await commands.setPrivateNotes.mutateAsync({ meetingId: meeting.id, text, expectedRevision });
            return [saved.upcoming, ...saved.past].find((m) => m?.id === meeting.id)?.privateNote.revision ?? 0;
          }}
        />
      </div>
    </section>
  );
}

// ── Moving the meeting ─────────────────────────────────────────────────────────

/** Move this meeting, or change how often you meet; both calendars follow. */
function MoveDialog({ meeting, cadence, pending, onClose, onSave }: {
  meeting: OneOnOneMeetingDto;
  cadence: OneOnOneCadence;
  pending: boolean;
  onClose: () => void;
  onSave: (scheduledAt: string, cadence: OneOnOneCadence) => Promise<void>;
}) {
  const t = useTranslations("oneOnOnes.Meeting");
  const w = useOneOnOneWords();
  const current = new Date(meeting.scheduledAt);
  const [date, setDate] = useState(localDate(current));
  const [time, setTime] = useState(TIME_SLOTS.includes(localTime(current)) ? localTime(current) : "10:00");
  const [rhythm, setRhythm] = useState(cadence);
  return (
    <Dialog open onOpenChange={(next) => { if (!next && !pending) onClose(); }}>
      <DialogContent className="w-[min(28rem,calc(100vw-2rem))] max-w-none sm:max-w-none">
        <DialogHeader>
          <DialogTitle>{t("moveTitle")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="move-date">{t("date")}</Label>
            <DatePicker id="move-date" value={date} min={localDate(new Date())} onChange={setDate} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="move-time">{t("time")}</Label>
            <Select value={time} onValueChange={setTime}>
              <SelectTrigger id="move-time" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{TIME_SLOTS.map((slot) => <SelectItem key={slot} value={slot}>{slot}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="move-rhythm">{t("howOften")}</Label>
          <Select value={rhythm} onValueChange={(value) => setRhythm(value as OneOnOneCadence)}>
            <SelectTrigger id="move-rhythm" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{CADENCES.map((c) => <SelectItem key={c} value={c}>{w.cadence[c]}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>{t("cancel")}</Button>
          <AsyncButton pending={pending} onClick={() => onSave(toInstant(date, time), rhythm).catch(() => undefined)}>{t("move")}</AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
