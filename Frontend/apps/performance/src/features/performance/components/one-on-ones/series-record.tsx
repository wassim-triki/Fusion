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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@repo/ds/components/ui/collapsible";
import { DatePicker } from "@repo/ds/components/ui/date-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Input } from "@repo/ds/components/ui/input";
import { Label } from "@repo/ds/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ds/components/ui/select";
import { AsyncButton, PageContainer, Said, StateWord, useBreadcrumbLabel, type BarTone } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, GoalLine, GoalMonths, PersonInitials } from "@repo/performance-ui";
import { CalendarCheck, Check, ChevronDown, Clock, EyeOff, History, PencilLine, Plus } from "@repo/ds/icons";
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
    ...meeting.suggestions.map((s): Entry => ({ key: sourceKey(s.kind, s.sourceId), kind: "suggestion", suggestion: s })),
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
 * A 1:1 where the meeting is the page (D-66): the agenda leads with what needs talking about, a goal in trouble open
 * with its line, the person's own words and what others said about it; a note on a topic marks it talked about and the
 * rest carries to the next meeting (D-64); actions for either person in place; in both calendars (D-39). Beside it,
 * the report's other goals, a private note and the latest praise.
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
  useRecentRecord("performance", { label: t("title", { name: firstName(other.displayName) }), kind: "1:1", href: `/performance/one-on-ones/${series.id}` });
  const upcoming = series.ended ? null : series.upcoming;
  const onAgenda = new Set(upcoming ? arrange(upcoming, series.first).topics.filter((e) => kindOf(e) === "Objective").map(sourceOf) : []);

  return (
    <PageContainer width="wide">
      <div className="mx-auto grid max-w-[1120px] gap-5">
        <header className="flex flex-wrap items-end gap-4 pt-2">
          <AvatarStack names={[me.displayName, other.displayName]} size="xl" className={series.ended ? "opacity-80" : undefined} />
          <div className="grid min-w-0 gap-1">
            <h1 className="type-page-title text-foreground">{t("title", { name: firstName(other.displayName) })}</h1>
            <p className="text-muted-foreground">
              {series.ended
                ? t(series.endReason === "PersonInactive" ? "endedLeft" : "endedLine", { day: series.endedAt ? fullDay(series.endedAt, locale) : "" })
                : upcoming
                  ? <MeetingWhen meeting={upcoming} first={series.first} cadence={w.cadence[series.cadence]} />
                  : null}
            </p>
          </div>
          {upcoming ? (
            <div className="ms-auto grid justify-items-end gap-1.5">
              <CalendarLink trigger={
                <button type="button" className="rounded-control hover:underline">
                  <Mark tone="ok" icon={<CalendarCheck className="size-3.5" />}>{t("inBothCalendars")}</Mark>
                </button>
              } />
              {series.can.write ? (
                <button type="button" className="type-body text-foreground underline-offset-4 hover:underline" onClick={() => setMoving(true)}>
                  {t("moveIt")}
                </button>
              ) : null}
            </div>
          ) : null}
        </header>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-[18px]">
            {upcoming ? <Agenda series={series} meeting={upcoming} me={me} other={other} /> : null}
            <PastMeetings meetings={series.past} />
          </div>

          <aside className="grid divide-y divide-border lg:sticky lg:top-20 [&>*]:py-5 [&>*:first-child]:pt-1">
            <GoalsBeside series={series} other={other} skip={onAgenda} />
            <AboutThem series={series} other={other} />
            {upcoming ? <PrivateNote series={series} meeting={upcoming} /> : null}
            <Lately series={series} />
          </aside>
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

/** A quiet label with its glyph. */
function Mark({ icon, children, tone = "muted" }: { icon: ReactNode; children: ReactNode; tone?: "muted" | "ok" }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 type-meta-strong", tone === "ok" ? "text-success" : "text-muted-foreground")}>
      <span aria-hidden className="shrink-0">{icon}</span>
      {children}
    </span>
  );
}

// ── The agenda ─────────────────────────────────────────────────────────────────

function Agenda({ series, meeting, me, other }: { series: OneOnOneSeriesDto; meeting: OneOnOneMeetingDto; me: OneOnOnePersonDto; other: OneOnOnePersonDto }) {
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
  const [open, setOpen] = useState<string | null>(lead);
  const [adding, setAdding] = useState(false);
  const writable = series.can.write && meeting.notesWritable;
  // Tasks added under a topic show there, once; the rest list at the bottom.
  const [placed, setPlaced] = useState<Record<string, OneOnOneActionDto[]>>({});
  const skip = new Set<string | null>([...topics.filter((e) => kindOf(e) === "Action").map(sourceOf), ...Object.values(placed).flat().map((a) => a.id)]);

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
            placed={placed[entry.key] ?? []}
            onPlaced={(task) => setPlaced({ ...placed, [entry.key]: [...(placed[entry.key] ?? []), task] })}
          />
        ))}
      </div>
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

      <Actions series={series} skip={skip} />
    </section>
  );
}

function Topic({ entry, open, onToggle, series, meeting, me, other, writable, feedback, placed, onPlaced }: {
  entry: Entry;
  open: boolean;
  onToggle: () => void;
  series: OneOnOneSeriesDto;
  meeting: OneOnOneMeetingDto;
  me: OneOnOnePersonDto;
  other: OneOnOnePersonDto;
  writable: boolean;
  feedback: OneOnOneSuggestionDto[];
  placed: OneOnOneActionDto[];
  onPlaced: (task: OneOnOneActionDto) => void;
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
  const late = suggestion?.kind === "Action" && suggestion.dueDate ? daysBetween(suggestion.dueDate, localDate(new Date())) : 0;
  const status = goal?.status ?? suggestion?.status ?? null;
  // The note is optional: a quiet button until one is written.
  const [noting, setNoting] = useState(false);
  const showNote = noting || Boolean(item?.note);

  return (
    <div className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="group grid w-full grid-cols-[36px_minmax(0,1fr)_auto_18px] items-center gap-3.5 py-3.5 text-start"
      >
        <TopicWell entry={entry} status={status} person={suggestion?.kind === "Action" ? suggestion.by : item && !item.sourceKind ? item.authorEmployeeId : null} name={nameOf} />
        <span className={cn("min-w-0 text-foreground", kind === "Objective" ? "type-narrative text-[1.1875rem] leading-snug" : "type-body")}>
          <TopicTitle entry={entry} series={series} me={me} />
        </span>
        <span className="flex items-center gap-3">
          {kind === "Objective" && status ? <GoalState status={status} since={suggestion?.at} /> : null}
          {late > 0 ? (
            <span className="inline-flex items-center gap-1.5 type-meta-strong text-destructive">
              <Clock className="size-3.5" aria-hidden />{t("daysLate", { count: late })}
            </span>
          ) : null}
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
        <div className="grid animate-in gap-4 pb-5 ps-[50px] fade-in-0 slide-in-from-top-1">
          {goal ? <GoalProgress goal={goal} /> : null}
          <Voices
            voices={[
              ...(goal?.lastNote ? [{ id: series.report.employeeId, name: series.report.displayName, short: firstName(series.report.displayName), at: goal.lastNoteAt, text: goal.lastNote }] : []),
              ...feedback.filter((f) => f.note).map((f) => ({ id: f.by, name: nameFrom(f.label), at: f.at, text: f.note! })),
              ...(suggestion && (suggestion.kind === "Praise" || suggestion.kind === "Feedback") && suggestion.note
                ? [{ id: suggestion.by, name: nameOf(suggestion.by) ?? nameFrom(suggestion.label), at: suggestion.at, text: suggestion.note }] : []),
            ]}
          />
          {writable && meeting.state === "Upcoming" ? (
            <div className="grid gap-1">
              {/* The saved task once the server has it; until then the one just typed. */}
              {placed.map((p) => <TaskRow key={p.id} action={meeting.actions.find((a) => a.id === p.id) ?? p} series={series} />)}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <ActionFrom series={series} me={me} other={other} onAdded={onPlaced} />
                {suggestion?.kind === "Action" && series.can.write ? (
                  <Button size="sm" variant="outline" onClick={() => commands.setActionDone.mutate({ actionId: suggestion.sourceId, done: true })}>
                    <Check className="size-3.5" data-icon="inline-start" />{t("markItDone")}
                  </Button>
                ) : null}
                {!showNote ? (
                  <Button size="sm" variant="ghost" onClick={() => setNoting(true)}>
                    <PencilLine className="size-3.5" data-icon="inline-start" />{t("addNote")}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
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
      ) : null}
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
function GoalProgress({ goal }: { goal: OneOnOneGoalDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const progress = useObjectiveProgress(goal.cycleId, goal.id).data;
  const today = localDate(new Date());
  const updates = [...(progress?.history ?? [])].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  // The figure is the line's last point, so the two never disagree.
  const percent = updates.at(-1)?.resultingProgress ?? goal.percent ?? 0;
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
        <span className="type-meta tabular-nums text-muted-foreground">{t("shouldBe", { pace: Math.round(goal.pace) })}</span>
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
            <span className="type-meta text-muted-foreground">
              <b className="type-meta-strong text-foreground">{v.short ?? v.name}</b>{v.at ? ` ${dayMonth(v.at, locale)}` : ""}
            </span>
            <Said>{v.text}</Said>
          </div>
        </div>
      ))}
    </div>
  );
}

/** "Add a task" under an open topic: written in place, for the other person unless switched to you, with an optional day. */
function ActionFrom({ series, me, other, onAdded }: { series: OneOnOneSeriesDto; me: OneOnOnePersonDto; other: OneOnOnePersonDto; onAdded: (task: OneOnOneActionDto) => void }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const commands = useOneOnOneCommands(series.id);
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState(other.employeeId);
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const owner = ownerId === me.employeeId ? me : other;
  const add = () => {
    if (!text.trim()) return;
    const id = newClientId();
    commands.addAction.mutate({ id, text: text.trim(), ownerEmployeeId: owner.employeeId, dueDate: due || null });
    const now = new Date().toISOString();
    onAdded({ id, text: text.trim(), ownerEmployeeId: owner.employeeId, dueDate: due || null, done: false, doneAt: null,
      createdInMeetingId: series.upcoming?.id ?? "", createdInMeetingAt: now, createdByEmployeeId: me.employeeId, carriedOver: false, overdue: false });
    setOpen(false);
    setText("");
    setDue("");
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
    <div className="flex w-full flex-wrap items-center gap-2">
      <Select value={ownerId} onValueChange={setOwnerId}>
        <SelectTrigger size="sm" aria-label={t("whose")} className="w-auto gap-1.5 ps-1.5 pe-2 type-control">
          <PersonInitials name={owner.displayName} id={owner.employeeId} size="xs" className="size-5 text-[0.5625rem]" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={other.employeeId}>{firstName(other.displayName)}</SelectItem>
          <SelectItem value={me.employeeId}>{t("you")}</SelectItem>
        </SelectContent>
      </Select>
      <Input
        autoFocus
        aria-label={t("addTask")}
        placeholder={owner === me ? t("whatYouWillDo") : t("whatTheyWillDo", { name: firstName(owner.displayName) })}
        value={text}
        maxLength={200}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); add(); }
          if (event.key === "Escape") setOpen(false);
        }}
        className="h-8 min-w-48 flex-1"
      />
      <DatePicker value={due} onChange={setDue} min={localDate(new Date())} placeholder={t("byWhen")} className="h-8 w-36" />
      <Button size="sm" onClick={add} disabled={!text.trim()}>{t("add")}</Button>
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
        className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-3.5 border-t border-border py-3 text-start type-body text-muted-foreground hover:text-foreground">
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

/** The tasks between the two, once each: a box to tick, whose it is, and when it's due. Late ones on the agenda stay there. */
function Actions({ series, skip }: { series: OneOnOneSeriesDto; skip: Set<string | null> }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const actions: OneOnOneActionDto[] = (series.upcoming?.actions ?? []).filter((a) => !skip.has(a.id));
  if (actions.length === 0) return null;
  return (
    <div className="mt-1 grid border-t border-border pt-3">
      <h3 className="mb-1 type-label text-foreground">{t("actions")}</h3>
      {actions.map((action) => <TaskRow key={action.id} action={action} series={series} />)}
    </div>
  );
}

/** One task: tick it done, whose it is, what, and when it's due (red once late). */
function TaskRow({ action, series }: { action: OneOnOneActionDto; series: OneOnOneSeriesDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const commands = useOneOnOneCommands(series.id);
  const nameOf = (id: string) => (id === series.manager.employeeId ? series.manager.displayName : series.report.displayName);
  const late = !action.done && action.dueDate ? daysBetween(action.dueDate, localDate(new Date())) : 0;
  return (
    <div id={`action-${action.id}`} className="grid scroll-mt-24 animate-in grid-cols-[20px_24px_minmax(0,1fr)_auto] items-center gap-3 py-2 fade-in-0">
      <button
        type="button"
        disabled={!series.can.write || action.done}
        aria-label={t("markDone", { text: action.text })}
        onClick={() => commands.setActionDone.mutate({ actionId: action.id, done: true })}
        className={cn("group/box grid size-[18px] place-items-center rounded-[5px] border-[1.5px] transition-colors",
          action.done ? "border-success bg-success text-background" : "border-muted-foreground hover:border-success hover:text-success")}
      >
        <Check className={cn("size-3", !action.done && "opacity-0 group-hover/box:opacity-100")} aria-hidden />
      </button>
      <PersonInitials name={nameOf(action.ownerEmployeeId)} id={action.ownerEmployeeId} size="xs" />
      <span className={cn("type-body", action.done ? "text-muted-foreground line-through" : "text-foreground")}>{action.text}</span>
      {action.done ? null : late > 0 ? (
        <span className="inline-flex items-center gap-1.5 type-meta-strong text-destructive"><Clock className="size-3.5" aria-hidden />{t("daysLate", { count: late })}</span>
      ) : action.dueDate ? (
        <span className="inline-flex items-center gap-1.5 type-meta text-muted-foreground"><Clock className="size-3.5" aria-hidden />{dayMonth(action.dueDate, locale)}</span>
      ) : null}
    </div>
  );
}

// ── Past meetings ──────────────────────────────────────────────────────────────

/** Meetings before this one, newest first: one line each, opening to what was noted. */
function PastMeetings({ meetings }: { meetings: OneOnOneMeetingDto[] }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const text = useAgendaText();
  const [all, setAll] = useState(false);
  if (meetings.length === 0) return null;
  const shown = all ? meetings : meetings.slice(0, 3);
  return (
    <section className="grid rounded-surface bg-card px-6 pt-5 pb-4" aria-labelledby="past-title">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 id="past-title" className="type-section-title text-foreground">{t("pastMeetings")}</h2>
        <span className="type-meta tabular-nums text-muted-foreground">{meetings.length}</span>
      </div>
      <div className="grid">
      {shown.map((meeting) => {
        const noted = meeting.agenda.filter((item) => item.discussed);
        const actions = meeting.actions.filter((a) => a.createdInMeetingId === meeting.id).length;
        return (
          <Collapsible key={meeting.id} className="border-t border-border first:border-t-0">
            <CollapsibleTrigger
              disabled={noted.length === 0}
              className="group grid w-full grid-cols-[4.5rem_minmax(0,1fr)_auto_16px] items-center gap-3.5 py-3 text-start disabled:cursor-default"
            >
              <span className="type-control-strong tabular-nums text-foreground">{dayMonth(meeting.scheduledAt, locale)}</span>
              <span className={cn("min-w-0 truncate type-body", noted.length ? "text-foreground" : "text-muted-foreground")}>
                {meeting.state === "NotHeld" ? t("notHeld") : noted.length === 0 ? t("nothingNoted") : noted.map((item) => text(item)).join(", ")}
              </span>
              <span className="flex items-center gap-3 type-meta tabular-nums text-muted-foreground">
                {noted.length > 0 ? <span className="inline-flex items-center gap-1" title={t("notesCount", { count: noted.length })}><PencilLine className="size-3.5" aria-hidden />{noted.length}</span> : null}
                {actions > 0 ? <span className="inline-flex items-center gap-1" title={t("actionsCount", { count: actions })}><Check className="size-3.5" aria-hidden />{actions}</span> : null}
              </span>
              {noted.length > 0 ? <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90" aria-hidden /> : <span />}
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-3 pb-4 ps-[5.375rem]">
              {noted.map((item) => (
                <div key={item.id} className="grid gap-1">
                  <span className="type-label text-foreground">{text(item)}</span>
                  <Said className="type-body">{item.note}</Said>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        );
      })}
      </div>
      {meetings.length > 3 && !all ? (
        <button type="button" onClick={() => setAll(true)} className="justify-self-start pt-1.5 type-control-strong text-foreground hover:underline">
          {t("showMore", { count: meetings.length - 3 })}
        </button>
      ) : null}
    </section>
  );
}

// ── Beside the meeting ─────────────────────────────────────────────────────────

/** The report's goals not already on the agenda, each with where it stands. */
function GoalsBeside({ series, other, skip }: { series: OneOnOneSeriesDto; other: OneOnOnePersonDto; skip: Set<string | null> }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const record = useObjectiveRecord();
  const context = series.context;
  const mine = series.viewerRole === "Report";
  const all = context?.goals ?? [];
  const goals = all.filter((g) => !skip.has(g.id));
  if (all.length > 0 && goals.length === 0) return null;
  const others = goals.length < all.length;
  const title = mine ? t(others ? "yourOtherGoals" : "yourGoals") : t(others ? "theirOtherGoals" : "theirGoals", { name: firstName(other.displayName) });
  return (
    <div className="grid gap-4">
      <h2 className="type-section-title text-foreground">{title}</h2>
      {goals.length === 0 ? (
        <span className="type-body text-muted-foreground">
          {context?.planDue ? t("noPlanDue", { day: dayMonth(context.planDue, locale) }) : t("noPlan")}
        </span>
      ) : (
        goals.map((goal) => (
          <button key={goal.id} type="button" className="group grid gap-1.5 text-start"
            onClick={() => record.open({ cycleId: goal.cycleId, objectiveId: goal.id })}>
            <span className="type-narrative text-foreground group-hover:underline">{goal.title}</span>
            {context?.planApproved ? (
              <span className="flex items-center gap-2.5">
                {goal.status ? <GoalState status={goal.status} /> : <StateWord tone="muted">{t("noUpdate")}</StateWord>}
                <PaceBar value={goal.percent ?? 0} pace={goal.pace} tone={goal.status ? BAR[goal.status] : "muted"} label={goal.title} />
                <span className="type-meta-strong tabular-nums text-foreground">{Math.round(goal.percent ?? 0)}%</span>
              </span>
            ) : null}
          </button>
        ))
      )}
    </div>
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
    <div className="grid gap-3">
      <h2 className="type-section-title text-foreground">{t("about", { name: firstName(other.displayName) })}</h2>
      <dl className="grid gap-2">
        {props.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 type-body">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-end font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PrivateNote({ series, meeting }: { series: OneOnOneSeriesDto; meeting: OneOnOneMeetingDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const commands = useOneOnOneCommands(series.id);
  return (
    <div className="grid gap-2.5">
      <h2 className="flex items-center gap-2 type-subsection-title text-foreground">
        <EyeOff className="size-4 text-muted-foreground" aria-hidden />{t("onlyYou")}
      </h2>
      <div className="rounded-control bg-card px-3.5 py-1.5">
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
    </div>
  );
}

/** The latest praise, once there's history. */
function Lately({ series }: { series: OneOnOneSeriesDto }) {
  const t = useTranslations("oneOnOnes.Meeting");
  const locale = useLocale();
  const praise = series.context?.latestPraise ?? null;
  if (!praise || series.first) return null;
  return (
    <div className="grid gap-3">
      <h2 className="type-subsection-title text-foreground">{t("lately")}</h2>
      <Link href={appHref(`/performance/feedback?tab=praise&praise=${praise.id}`)} className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-3">
        <PersonInitials name={praise.authorName} id={praise.authorEmployeeId} size="sm" />
        <span className="grid gap-0.5">
          <span className="type-meta text-muted-foreground">
            <b className="type-meta-strong text-foreground">{firstName(praise.authorName)}</b> {dayMonth(praise.at, locale)}
          </span>
          <Said>{praise.message}</Said>
        </span>
      </Link>
    </div>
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
