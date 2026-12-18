"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { PerformanceReviewDto, ReviewItemAssessmentDto, ReviewYearItemDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button, buttonVariants } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check, ChevronDown, Info, Measurement, Sparkles, X } from "@repo/ds/icons";
import { AsyncButton, KindMark, Said, Section, StateWord, type Kind } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useReviewActions, useReviewsApi, useReviewYear, useReviewYearPicks } from "../../api/use-review-work";
import { useWorkspaceContext } from "../../api/use-workspace";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { dayMonth } from "../year/year-words";
import { GradeChange, gradeOf, names, useMeasureWords, useReviewDraftForm } from "./review-form";
import { ProgressRing } from "./review-parts";

/** One thing she writes about: one of her goals (words optional) or one of the round's questions (required to send). */
export interface Entry { id: string; kind: "Goal" | "Question"; title: string; goal?: ReviewItemAssessmentDto }
export interface Words { text: string; citations: { text: string; key: string }[] }

export const EMPTY: Words = { text: "", citations: [] };
/** What sits beside an answer before she asks for more: two at most, as drawn (B-764). */
const BESIDE = 2;
const YEAR_KIND: Record<string, Kind> = {
  objective: "goal", evidence: "goal", praise: "praise", feedback: "feedback", "one-on-one": "meeting", "private-note": "meeting", peer: "ask",
};

/**
 * The person's self-review (B-764, version B): her goals and the round's questions as entries she opens one at a time,
 * her words readable under each once written; an open entry is a writing desk with what her year says about it beside
 * the field, ticked to draft from. Then how she worked, her year overall, and what's left with Send at the foot.
 * Once sent the same page reads back, with Take it back while the manager hasn't sent theirs.
 */
export function SelfReview({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Self");
  const locale = useLocale();
  const readOnly = !record.canEditSelfAssessment;
  const { reviewer } = names(record);
  const form = useReviewDraftForm(record, "self");
  const year = useReviewYear(record.id);
  const picks = useReviewYearPicks(record.id, !readOnly);
  const actions = useReviewActions(record.id);

  const goals = record.items.filter((item) => item.kind === "Objective");
  const competencies = record.items.filter((item) => item.kind === "Competency");
  const questions = record.questions.filter((question) => question.audience === "Person");
  const entries: Entry[] = [
    ...goals.map((goal) => ({ id: goal.itemId, kind: "Goal" as const, title: goal.title, goal })),
    ...questions.map((question) => ({ id: question.questionId, kind: "Question" as const, title: question.text })),
  ];
  const words = (entry: Entry): Words => (entry.kind === "Goal" ? form.draft.words[entry.id] : form.draft.answers[entry.id]) ?? EMPTY;
  const written = (entry: Entry) => Boolean(words(entry).text.trim());
  const setWords = (entry: Entry, next: Words) => form.change((d) => entry.kind === "Goal"
    ? { ...d, words: { ...d.words, [entry.id]: next } }
    : { ...d, answers: { ...d.answers, [entry.id]: next } });

  const [open, setOpen] = useState<string | null>(() => (readOnly ? null : entries.find((entry) => !written(entry))?.id ?? null));
  const [bring, setBring] = useState<string | null>(null);
  useEffect(() => {
    if (!bring) return;
    const el = document.getElementById(bring);
    const box = el?.getBoundingClientRect();
    if (el && box && (box.top < 80 || box.top > window.innerHeight - 160)) el.scrollIntoView({ block: "start", behavior: "smooth" });
    setBring(null);
  }, [bring]);
  const openEntry = (id: string | null) => { setOpen(id); if (id) setBring(`entry-${id}`); };

  const unanswered = entries.filter((entry) => entry.kind === "Question" && !written(entry));
  const unrated = competencies.filter((item) => form.draft.ratings[item.itemId] == null);
  const ratingsLeft = unrated.length + (form.draft.overall == null ? 1 : 0);
  const ready = unanswered.length === 0 && ratingsLeft === 0;

  const next = (from: string) => {
    const at = entries.findIndex((entry) => entry.id === from);
    const after = [...entries.slice(at + 1), ...entries.slice(0, at)].find((entry) => !written(entry));
    if (after) return openEntry(after.id);
    setOpen(null);
    if (ratingsLeft) setBring(unrated[0] ? `rate-${unrated[0].itemId}` : "overall");
  };
  const takeMeThere = () => {
    if (unanswered[0]) return openEntry(unanswered[0].id);
    setBring(unrated[0] ? `rate-${unrated[0].itemId}` : "overall");
  };
  const send = () => form.send()
    .then(() => toast.success(t("sent", { name: reviewer })))
    .catch((error) => reportPerformanceFailure(error, t("couldntSend")));
  const takeBack = () => actions.takeBack.mutateAsync(undefined)
    .then(() => toast.success(t("takenBack")))
    .catch((error) => reportPerformanceFailure(error, t("couldntTakeBack")));

  const yearItems = useMemo(() => year.data ?? [], [year.data]);
  const byKey = useMemo(() => new Map(yearItems.map((item) => [item.key, item])), [yearItems]);
  const sentAt = record.selfAssessment?.submittedAt ?? null;
  const due = record.schedule?.selfAssessmentDue ?? record.dueDate;
  const left = due ? Math.round((new Date(`${due.slice(0, 10)}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : null;
  const line = readOnly
    ? sentAt ? t("sentOn", { name: reviewer, day: dayMonth(sentAt, locale) }) : t("notSent")
    : !due ? record.reviewRoundName
      : left! > 0 ? t("dueIn", { day: dayMonth(due, locale), left: left! }) : left === 0 ? t("dueToday") : t("wasDue", { day: dayMonth(due, locale) });

  const goalEntries = entries.filter((entry) => entry.kind === "Goal");
  const questionEntries = entries.filter((entry) => entry.kind === "Question");
  const renderEntry = (entry: Entry) => (
    <EntryRow key={entry.id} entry={entry} words={words(entry)} open={open === entry.id} readOnly={readOnly}
      onToggle={() => setOpen(open === entry.id ? null : entry.id)}>
      <Desk record={record} entry={entry} words={words(entry)} onWords={(next) => setWords(entry, next)}
        beside={besideOf(entry, picks.data, picks.isLoading, yearItems, byKey)} rest={yearItems} loading={year.isLoading || picks.isLoading}
        grade={entry.goal ? form.draft.grades[entry.id] ?? null : null}
        onGrade={(grade) => form.change((d) => ({ ...d, grades: { ...d.grades, [entry.id]: grade } }))}
        last={!entries.some((other) => other.id !== entry.id && !written(other))} ready={ready} onNext={() => next(entry.id)} />
    </EntryRow>
  );

  return (
    <div className="mx-auto grid max-w-[1080px] gap-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-1 pt-2">
        <div className="grid gap-1.5">
          <h1 className="type-page-title text-foreground">{readOnly && sentAt ? t("hasIt", { name: reviewer }) : t("title")}</h1>
          <p className="type-body text-foreground">{line}</p>
        </div>
        {readOnly ? (
          record.canTakeBack ? (
            <AsyncButton variant="outline" pending={actions.takeBack.isLoading} onClick={() => void takeBack()}>
              <X data-icon="inline-start" aria-hidden />{t("takeItBack")}
            </AsyncButton>
          ) : null
        ) : (
          <span role="status" className="type-meta text-muted-foreground">
            {form.state === "saving" ? t("saving") : form.state === "saved" ? t("saved") : form.state === "failed" ? t("notSaved") : null}
          </span>
        )}
      </header>

      {goalEntries.length ? <Section title={t("yourGoals")}>{goalEntries.map(renderEntry)}</Section> : null}
      {questionEntries.length ? <Section title={t("inYourWords")}>{questionEntries.map(renderEntry)}</Section> : null}
      {competencies.length ? (
        <Section id="how-you-worked" title={t("howYouWorked")}>
          <Ratings record={record} items={competencies} readOnly={readOnly} value={(id) => form.draft.ratings[id] ?? null}
            onPick={(id, value) => form.change((d) => ({ ...d, ratings: { ...d.ratings, [id]: value } }))} />
        </Section>
      ) : null}
      <Section id="overall" className="scroll-mt-24" title={t("yourYearOverall")}
        meta={record.year?.lastResult?.label ? t("lastYear", { name: reviewer, label: record.year.lastResult.label }) : undefined}>
        <Overall record={record} readOnly={readOnly} value={form.draft.overall} onPick={(value) => form.change((d) => ({ ...d, overall: value }))} />
      </Section>

      {readOnly ? null : (
        <div role="status" className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-surface bg-popover px-6 py-4 shadow-overlay">
          <p className="type-section-title text-foreground">
            {ready ? t("readyFor", { name: reviewer })
              : unanswered.length && ratingsLeft ? t("leftBoth", { questions: unanswered.length, ratings: ratingsLeft })
                : unanswered.length ? t("leftQuestions", { count: unanswered.length }) : t("leftRatings", { count: ratingsLeft })}
          </p>
          {ready ? (
            <AsyncButton pending={form.sending} onClick={() => void send()}>
              <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="xs" className="size-[22px]" />
              {t("sendTo", { name: reviewer })}
            </AsyncButton>
          ) : <Button variant="outline" onClick={takeMeThere}>{t("takeMeThere")}</Button>}
        </div>
      )}
    </div>
  );
}

/** What sits beside an entry: the server's picks, else (no AI, nothing matched) the latest things people said. */
export function besideOf(entry: Entry, picks: { kind: string; id: string; keys: string[] }[] | undefined, loading: boolean,
  items: readonly ReviewYearItemDto[], byKey: Map<string, ReviewYearItemDto>): ReviewYearItemDto[] {
  if (loading) return [];
  const picked = (picks?.find((pick) => pick.id === entry.id)?.keys ?? []).map((key) => byKey.get(key)).filter((item): item is ReviewYearItemDto => Boolean(item));
  if (picked.length || entry.kind === "Goal") return picked.slice(0, BESIDE);
  return items.filter((item) => item.kind === "praise" || item.kind === "feedback").slice(0, BESIDE);
}

/** One goal or question: its title, her words under it once written, Write or Edit; open, the desk under it. */
export function EntryRow({ entry, words, open, readOnly, onToggle, children }: {
  entry: Entry;
  words: Words;
  open: boolean;
  readOnly: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("reviews.Self");
  const goal = entry.goal;
  const share = goal ? Math.round(gradeOf(goal, "self") * 100) : null;
  const said = words.text.trim();
  const risky = goal?.status === "AtRisk" || goal?.status === "OffTrack";
  return (
    <article id={`entry-${entry.id}`} className="scroll-mt-24 border-t border-border first:border-t-0">
      <div className={cn("relative grid items-center gap-x-5 py-4", goal ? "grid-cols-[56px_minmax(0,1fr)_auto]" : "grid-cols-[24px_minmax(0,1fr)_auto]")}>
        {goal ? <ProgressRing value={share} size={56} tone={risky ? "warning" : "success"} /> : (
          <span aria-hidden className={cn("grid size-6 place-items-center rounded-full", said ? "bg-success text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]")}>
            {said ? <Check className="size-3.5" /> : null}
          </span>
        )}
        <div className="grid min-w-0 gap-2.5">
          <h3 className="type-subsection-title text-foreground">
            {readOnly ? entry.title : (
              // The whole row opens it; the button is the title so its name is what she reads.
              <button type="button" aria-expanded={open} onClick={onToggle}
                className="text-start outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:ring-2 focus-visible:after:ring-ring hover:underline hover:underline-offset-4">
                {entry.title}
              </button>
            )}
          </h3>
          {goal && !open ? <GoalChips goal={goal} /> : null}
          {said && !open ? <WordsBlock text={said} clamp /> : null}
          {readOnly && !said && entry.kind === "Question" ? <p className="type-body text-muted-foreground">{t("leftEmpty")}</p> : null}
        </div>
        {readOnly || open ? <span /> : (
          <span aria-hidden className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none")}>{said ? t("edit") : t("write")}</span>
        )}
      </div>
      {open && !readOnly ? children : null}
    </article>
  );
}

/** A goal at a glance: its state, how far its measure got, and its weight in the plan. */
export function GoalChips({ goal }: { goal: ReviewItemAssessmentDto }) {
  const t = useTranslations("reviews.Form");
  const tStatus = useTranslations("reviews.Form.status");
  const measure = useMeasureWords();
  const tone = goal.status === "OnTrack" ? "ok" : goal.status === "AtRisk" ? "warn" : goal.status === "OffTrack" ? "bad" : "muted";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {goal.status ? <StateWord tone={tone}>{tStatus(goal.status)}</StateWord> : null}
      <span className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-2.5 py-1 type-meta text-foreground">
        <Measurement aria-hidden className="size-3.5 text-muted-foreground" />{measure(goal)}
      </span>
      {goal.weight ? <span className="rounded-full bg-inlay px-2.5 py-1 type-meta text-foreground">{t("weight", { weight: goal.weight })}</span> : null}
    </div>
  );
}

/** Someone's words under a goal or a question: on a soft inlay, in the serif, with their face when it isn't the reader's own. */
export function WordsBlock({ text, person, clamp }: { text: string; person?: { name: string; id: string }; clamp?: boolean }) {
  return (
    <div className="flex max-w-[78ch] items-start gap-3 rounded-control bg-inlay px-4 py-3">
      {person ? <PersonInitials name={person.name} id={person.id} size="xs" className="mt-0.5 size-6 shrink-0" /> : null}
      <Said className={cn("min-w-0", clamp && "line-clamp-4")}>{text}</Said>
    </div>
  );
}

/** The open entry: her words on the left, what her year says about it on the right, ticked to draft from. */
export function Desk({ record, entry, words, onWords, beside, rest, loading, grade, onGrade, last, ready, onNext, fromLabel }: {
  record: PerformanceReviewDto;
  entry: Entry;
  words: Words;
  onWords: (next: Words) => void;
  beside: ReviewYearItemDto[];
  rest: readonly ReviewYearItemDto[];
  loading: boolean;
  grade: { grade: number; reason: string } | null;
  onGrade: (next: { grade: number; reason: string } | null) => void;
  last: boolean;
  ready: boolean;
  onNext: () => void;
  /** "From your year" / "From Yasmine's year". */
  fromLabel?: string;
}) {
  const t = useTranslations("reviews.Self");
  const reviews = useReviewsApi();
  const context = useWorkspaceContext();
  const measure = useMeasureWords();
  const ai = context.data?.capabilities.aiReviewDrafts === true;
  const [ticked, setTicked] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [missed, setMissed] = useState<"abstained" | "failed" | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { field.current?.focus({ preventScroll: true }); }, []);

  const drafted = words.citations.length > 0;
  const empty = !words.text.trim();
  const shown = new Set(beside.map((item) => item.key));
  const others = rest.filter((item) => !shown.has(item.key) && item.kind !== "evidence");
  const toggle = (key: string) => setTicked((keys) => keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);

  const draft = async () => {
    setDrafting(true);
    setMissed(null);
    try {
      const from = ticked.length ? ticked : beside.map((item) => item.key);
      const result = await reviews.draft(record.id, entry.kind, entry.id, from.length ? from : undefined);
      if (result.outcome === "Abstained" || result.sentences.length === 0) { setMissed("abstained"); return; }
      const citations = result.sentences.map((s) => ({ text: s.text.trim(), key: s.sources[0]?.key ?? "" })).filter((c) => c.key);
      onWords({ text: citations.map((c) => c.text).join(" "), citations });
    } catch {
      setMissed("failed");
    } finally {
      setDrafting(false);
    }
  };
  const draftLabel = drafted ? t("draftAgain")
    : ticked.length === 0 ? t("draftForMe")
      : ticked.length === 1 ? (beside.length > 1 || others.length ? t("draftFromThisOne") : t("draftFromThis"))
        : ticked.length === 2 ? t("draftFromBoth") : t("draftFromThese", { count: ticked.length });

  return (
    <div className="grid gap-6 pb-7 duration-200 animate-in fade-in-0 slide-in-from-top-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:ps-[76px]">
      <div className="grid content-start gap-3">
        {entry.goal ? (
          <GoalFacts goal={entry.goal} measure={measure(entry.goal)} grade={grade} onGrade={onGrade} />
        ) : null}
        {drafting ? (
          <div role="status" aria-label={t("drafting")} className="grid min-h-[236px] content-start gap-3 rounded-surface bg-inlay px-5 py-5">
            <span className="inline-flex items-center gap-1.5 type-meta-strong text-[var(--identity-4)]"><Sparkles aria-hidden className="size-3.5" />{t("drafting")}</span>
            <Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-10/12" /><Skeleton className="h-4 w-6/12" />
          </div>
        ) : (
          <Textarea ref={field} aria-label={entry.title} placeholder={t("placeholder")} value={words.text}
            className="min-h-[236px] resize-none rounded-surface px-5 py-4 type-body [field-sizing:content]"
            onChange={(event) => onWords({ text: event.target.value, citations: [] })} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {ai && (empty || drafted) ? (
              <Button variant="outline" disabled={drafting} onClick={() => void draft()}>
                <Sparkles aria-hidden className="size-4 text-[var(--identity-4)]" />{missed === "failed" ? t("tryAgain") : draftLabel}
              </Button>
            ) : null}
            {missed ? <span role="status" className="type-body text-muted-foreground">{missed === "failed" ? t("couldntDraft") : t("tooLittle")}</span> : null}
          </div>
          <Button variant={ready ? "outline" : "default"} onClick={onNext}>{last ? t("done") : t("next")}</Button>
        </div>
      </div>

      <div className="grid content-start gap-1.5" aria-label={fromLabel ?? t("fromYourYear")} role="group">
        <h4 className="px-3 type-label text-foreground">{fromLabel ?? t("fromYourYear")}</h4>
        {loading ? (
          <div className="grid gap-2 px-3 pt-1"><Skeleton className="h-20 w-full rounded-surface" /><Skeleton className="h-20 w-full rounded-surface" /></div>
        ) : (
          <>
            {beside.map((item) => <YearPick key={item.key} item={item} on={ticked.includes(item.key)} onToggle={() => toggle(item.key)} />)}
            {beside.length === 0 && !more ? <p className="px-3 py-2 type-body text-muted-foreground">{t("nothingAbout")}</p> : null}
            {more ? (
              <div className="grid max-h-[420px] gap-1.5 overflow-y-auto">
                {others.map((item) => <YearPick key={item.key} item={item} on={ticked.includes(item.key)} onToggle={() => toggle(item.key)} />)}
              </div>
            ) : null}
            {others.length ? (
              <button type="button" onClick={() => setMore((m) => !m)}
                className="inline-flex items-center gap-1.5 justify-self-start rounded-control px-3 py-2 type-control-strong text-primary-ink hover:bg-inlay">
                {more ? t("less") : t("more", { count: others.length })}
                <ChevronDown aria-hidden className={cn("size-4 transition-transform", more && "rotate-180")} />
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/** The goal's facts inside the open goal: its measure, its state, and the grade changed by hand with a reason (D-38). */
function GoalFacts({ goal, measure, grade, onGrade }: {
  goal: ReviewItemAssessmentDto;
  measure: string;
  grade: { grade: number; reason: string } | null;
  onGrade: (next: { grade: number; reason: string } | null) => void;
}) {
  const tStatus = useTranslations("reviews.Form.status");
  const tone = goal.status === "OnTrack" ? "ok" : goal.status === "AtRisk" ? "warn" : goal.status === "OffTrack" ? "bad" : "muted";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="type-body text-foreground">{measure}</span>
      {goal.status ? <StateWord tone={tone}>{tStatus(goal.status)}</StateWord> : null}
      <GradeChange item={goal} value={grade} onChange={onGrade} className="ms-auto" />
    </div>
  );
}

/** One thing from her year as a pick: its kind's mark, who and when, the words, and a tick. */
function YearPick({ item, on, onToggle }: { item: ReviewYearItemDto; on: boolean; onToggle: () => void }) {
  const t = useTranslations("reviews.Self.from");
  const locale = useLocale();
  const day = dayMonth(item.at, locale);
  const head = item.kind === "praise" || item.kind === "feedback" || item.kind === "peer" ? t("person", { who: item.who ?? "", day })
    : item.kind === "objective" ? t("you", { day })
      : item.kind === "one-on-one" ? t("oneOnOne", { day })
        : item.kind === "private-note" ? t("note", { day }) : t("file", { day });
  const words = item.body?.trim() || item.title;
  return (
    // eslint-disable-next-line no-restricted-syntax -- each thing from her year is its own toggle, ticked to draft from
    <button type="button" aria-pressed={on} onClick={onToggle}
      className={cn("grid grid-cols-[30px_minmax(0,1fr)_22px] items-start gap-x-3 gap-y-1 rounded-surface px-3 py-3 text-start transition-colors",
        on ? "bg-primary-tint" : "hover:bg-inlay")}>
      <KindMark kind={YEAR_KIND[item.kind] ?? "goal"} />
      <span className="type-label leading-[30px] text-foreground">{head}</span>
      <span aria-hidden className={cn("mt-1 grid size-[22px] place-items-center rounded-detail",
        on ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]")}>
        {on ? <Check className="size-3.5" /> : null}
      </span>
      {words ? <Said as="span" className="col-start-2 col-end-4 line-clamp-4">{words}</Said> : null}
    </button>
  );
}

/** How she worked: each skill a row on the company's scale, the level's words behind an info button. */
export function Ratings({ record, items, readOnly, value, onPick, theirs }: {
  record: PerformanceReviewDto;
  items: ReviewItemAssessmentDto[];
  readOnly: boolean;
  value: (id: string) => number | null;
  onPick: (id: string, value: number) => void;
  /** The manager's side: the person's own pick, as their face on that level. */
  theirs?: (id: string) => number | null;
}) {
  const t = useTranslations("reviews.Self");
  const [why, setWhy] = useState<string | null>(null);
  const levels = record.ratingScale;
  const template = { gridTemplateColumns: `minmax(11rem,1.6fr) repeat(${levels.length}, minmax(4.5rem,1fr))` };
  return (
    <div className="overflow-x-auto">
      <div className="min-w-max lg:min-w-0">
        <div style={template} className="grid items-end pb-2" aria-hidden>
          <span />
          {levels.map((level) => <span key={level.value} className="px-1 text-center type-meta-strong text-muted-foreground">{level.label}</span>)}
        </div>
        {items.map((item) => {
          const text = item.expectation?.text ?? item.description;
          const picked = value(item.itemId);
          const hers = theirs?.(item.itemId) ?? null;
          return (
            <div key={item.itemId} id={`rate-${item.itemId}`} className="scroll-mt-24 border-t border-border">
              {/* eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning) */}
              <div style={template} role="radiogroup" aria-label={item.title} className="grid items-center">
                <span className="flex min-h-14 items-center gap-1.5">
                  <span className="type-label text-foreground">{item.title}</span>
                  {text ? (
                    <button type="button" aria-expanded={why === item.itemId} aria-label={t("whatItAsks", { skill: item.title })}
                      onClick={() => setWhy(why === item.itemId ? null : item.itemId)}
                      className="grid size-7 place-items-center rounded-control-sm text-muted-foreground hover:bg-inlay hover:text-foreground">
                      <Info aria-hidden className="size-4" />
                    </button>
                  ) : null}
                </span>
                {levels.map((level) => (
                  // eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning)
                  <button key={level.value} type="button" role="radio" aria-checked={picked === level.value} disabled={readOnly}
                    aria-label={`${item.title}: ${level.label}`} title={level.description ?? undefined}
                    onClick={() => onPick(item.itemId, level.value)}
                    className="group relative grid min-h-14 place-items-center rounded-control disabled:cursor-default">
                    <span className={cn("grid size-[30px] place-items-center rounded-full transition-colors",
                      picked === level.value ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)] group-enabled:group-hover:bg-inlay")}>
                      {picked === level.value ? <Check className="size-4" /> : null}
                    </span>
                    {hers === level.value ? <TheirFace record={record} className="top-1.5 end-[calc(50%-26px)]" /> : null}
                  </button>
                ))}
              </div>
              {why === item.itemId && text ? (
                <p className="max-w-[70ch] pb-4 type-body text-foreground duration-200 animate-in fade-in-0">
                  {item.expectation ? <span className="text-muted-foreground">{t("expectedAt", { level: item.expectation.level })} </span> : null}{text}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Her year overall: the scale's levels as one row of large choices, the picked level's meaning under it. */
export function Overall({ record, readOnly, value, onPick, theirs }: { record: PerformanceReviewDto; readOnly: boolean; value: number | null; onPick: (value: number) => void; theirs?: number | null }) {
  const t = useTranslations("reviews.Self");
  const meaning = record.ratingScale.find((level) => level.value === value)?.description;
  return (
    <div className="grid gap-3">
      {/* eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning) */}
      <div role="radiogroup" aria-label={t("yourYearOverall")} className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
        {record.ratingScale.map((level) => (
          // eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning)
          <button key={level.value} type="button" role="radio" aria-checked={value === level.value} disabled={readOnly} onClick={() => onPick(level.value)}
            className={cn("relative min-h-16 rounded-control px-2 py-2 text-center type-control-strong transition-colors disabled:cursor-default",
              value === level.value ? "bg-primary text-primary-foreground" : "bg-inlay text-foreground enabled:hover:shadow-[inset_0_0_0_1.5px_var(--border)]")}>
            {level.label}
            {theirs === level.value ? <TheirFace record={record} className="-top-2 end-2" /> : null}
          </button>
        ))}
      </div>
      {meaning ? <p className="type-body text-muted-foreground first-letter:uppercase">{meaning}</p> : null}
    </div>
  );
}

/** The person's face on the level they picked themselves, read on the manager's side. */
function TheirFace({ record, className }: { record: PerformanceReviewDto; className: string }) {
  return (
    <span className={cn("absolute rounded-full ring-2 ring-card", className)} title={record.subjectDisplayName} aria-hidden>
      <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="xs" className="size-5" />
    </span>
  );
}
