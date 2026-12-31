"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import type { PerformanceReviewDto, ReviewItemAssessmentDto, ReviewYearItemDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button, buttonVariants } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check, ChevronDown, Info, Pencil, Sparkles, X } from "@repo/ds/icons";
import { AsyncButton, KIND_ICON, KIND_TEXT, Said, Section, StateWord, type Kind } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useReviewActions, useReviewsApi, useReviewYear, useReviewYearPicks } from "../../api/use-review-work";
import { useWorkspaceContext } from "../../api/use-workspace";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { dayMonth, firstName } from "../year/year-words";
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

  // Every row starts closed: the page is read first, then its reader picks where to write.
  const [open, setOpen] = useState<string | null>(null);
  const [bring, setBring] = useState<string | null>(null);
  useEffect(() => {
    if (!bring) return;
    // Once the rows have finished opening and closing, so it lands where the row stays.
    const timer = setTimeout(() => {
      const el = document.getElementById(bring);
      const box = el?.getBoundingClientRect();
      if (el && box && (box.top < 80 || box.top > window.innerHeight - 160)) el.scrollIntoView({ block: "start", behavior: "smooth" });
      setBring(null);
    }, REVEAL);
    return () => clearTimeout(timer);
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
        about={aboutOf(entry, picks.data, yearItems)} rest={yearItems} loading={year.isLoading || (entry.kind === "Question" && picks.isLoading)}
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
        <Section id="how-you-worked" title={t(readOnly ? "howYouWorked" : "rateSkills")}>
          <Ratings record={record} items={competencies} readOnly={readOnly} value={(id) => form.draft.ratings[id] ?? null}
            onPick={(id, value) => form.change((d) => ({ ...d, ratings: { ...d.ratings, [id]: value } }))} />
        </Section>
      ) : null}
      <Section id="overall" className="scroll-mt-24" title={t("yourYearOverall")}
        meta={record.year?.lastResult?.label ? t("lastYear", { name: reviewer, label: record.year.lastResult.label }) : undefined}>
        <Overall record={record} readOnly={readOnly} value={form.draft.overall} onPick={(value) => form.change((d) => ({ ...d, overall: value }))} />
      </Section>

      {readOnly ? null : (
        <div role="status" data-bottom-bar className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-surface bg-popover px-6 py-4 shadow-overlay max-2xl:pe-14">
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

type Picks = { kind: string; id: string; keys: string[] }[] | undefined;

/**
 * What the year holds about an entry. A goal's is known at once: what people said about it, then its own update. A
 * question's is the server's picks, which can take a moment.
 */
export function aboutOf(entry: Entry, picks: Picks, items: readonly ReviewYearItemDto[]): ReviewYearItemDto[] {
  if (entry.kind === "Goal") {
    const said = items.filter((item) => (item.kind === "feedback" || item.kind === "praise") && item.title === entry.title);
    const own = items.filter((item) => item.key === `objective:${entry.id.replaceAll("-", "")}` && item.body);
    return [...said, ...own].slice(0, BESIDE);
  }
  const keys = picks?.find((pick) => pick.id === entry.id)?.keys ?? [];
  return keys.map((key) => items.find((item) => item.key === key)).filter((item): item is ReviewYearItemDto => Boolean(item)).slice(0, BESIDE);
}

/** The pair of cards beside an entry: what's about it, then what people said lately and the 1:1s for the places left. */
function pairOf(about: readonly ReviewYearItemDto[], items: readonly ReviewYearItemDto[]): ReviewYearItemDto[] {
  const said = items.filter((item) => item.kind === "praise" || item.kind === "feedback");
  const talked = items.filter((item) => item.kind === "one-on-one");
  return once([...about, ...said, ...talked]).slice(0, BESIDE);
}

/** The same words said twice in the year show once, where they come first. */
function once(items: readonly ReviewYearItemDto[]): ReviewYearItemDto[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const words = item.body?.trim() || item.key;
    return seen.has(words) ? false : (seen.add(words), true);
  });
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
  const grade = goal ? gradeOf(goal, "self") : 0;
  const said = words.text.trim();
  const title = readOnly ? entry.title : (
    // The whole row opens it; the button is the title so its name is what she reads.
    <button type="button" aria-expanded={open} onClick={onToggle}
      className="text-start outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:ring-2 focus-visible:after:ring-ring">
      {entry.title}
    </button>
  );
  return (
    <article id={`entry-${entry.id}`} className="scroll-mt-24 border-t border-border first:border-t-0">
      <div className={cn("relative grid items-center gap-x-5 py-4", "max-sm:gap-x-4", goal ? "grid-cols-[56px_minmax(0,1fr)_auto] max-sm:grid-cols-[56px_minmax(0,1fr)]" : "grid-cols-[24px_minmax(0,1fr)_auto]")}>
        {goal ? <GoalRing goal={goal} grade={grade} /> : (
          <span aria-hidden className={cn("grid size-6 place-items-center rounded-full", said ? "bg-success text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]")}>
            {said ? <Check className="size-3.5" /> : null}
          </span>
        )}
        <div className="grid min-w-0 gap-2.5">
          {goal ? <GoalGlance goal={goal} grade={grade} title={title} />
            : <h3 className="type-subsection-title text-foreground">{title}</h3>}
          {readOnly && !said && entry.kind === "Question" ? <p className="type-body text-muted-foreground">{t("leftEmpty")}</p> : null}
        </div>
        {readOnly ? <span /> : (
          <span aria-hidden className={cn(buttonVariants({ variant: open ? "ghost" : "outline" }), "pointer-events-none min-w-[82px]", goal && "max-sm:col-start-2 max-sm:mt-2.5 max-sm:justify-self-start")}>
            {open ? null : <Pencil data-icon="inline-start" aria-hidden />}{open ? t("close") : said ? t("edit") : t("write")}
          </span>
        )}
        {said && (readOnly || !open) ? <div className={cn("col-span-2 col-start-2 mt-2.5", goal && "max-sm:col-span-1")}><WordsBlock text={said} clamp /></div> : null}
      </div>
      <Reveal open={open && !readOnly}>{children}</Reveal>
    </article>
  );
}

/** How far the goal got: a ring, or a full mark once it's all there. */
export function GoalRing({ goal, grade }: { goal: ReviewItemAssessmentDto; grade: number }) {
  const t = useTranslations("reviews.ProgressRing");
  const share = Math.round(grade * 100);
  if (share >= 100)
    return (
      <span role="img" aria-label={t("progress", { share })} className="grid size-14 shrink-0 place-items-center rounded-full bg-success text-white dark:text-black">
        <Check aria-hidden className="size-7" />
      </span>
    );
  return <ProgressRing value={share} size={56} tone={goal.status === "AtRisk" || goal.status === "OffTrack" ? "warning" : "success"} />;
}

/** A goal at a glance: its title and how far its measure got (when the ring doesn't say it already), then its state and its weight in the plan, lined up down the list. */
export function GoalGlance({ goal, grade, title }: { goal: ReviewItemAssessmentDto; grade: number; title: ReactNode }) {
  const t = useTranslations("reviews.Form");
  const tStatus = useTranslations("reviews.Form.status");
  const measure = useMeasureWords();
  const done = grade >= 1;
  const tone = done || goal.status === "OnTrack" ? "ok" : goal.status === "AtRisk" ? "warn" : goal.status === "OffTrack" ? "bad" : "muted";
  const counted = goal.measurement?.method === "WeightedMilestones" || goal.measurement?.method === "NumericTarget";
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="grid min-w-56 flex-1 gap-1">
        <h3 className="font-editorial text-[18px] leading-snug text-foreground">{title}</h3>
        {counted ? <p className="type-body text-foreground">{measure(goal)}</p> : null}
      </div>
      <span className="flex w-24 items-center">{done ? <span className="text-[13px] font-semibold text-success">{t("done")}</span> : goal.status ? <StateWord tone={tone}>{tStatus(goal.status)}</StateWord> : null}</span>
      <span className="w-28 type-label tabular-nums text-foreground">{goal.weight ? t("weight", { weight: goal.weight }) : null}</span>
    </div>
  );
}

/** Someone's words under a goal or a question: on a soft inlay, in the serif, with their face when it isn't the reader's own. */
export function WordsBlock({ text, person, clamp }: { text: string; person?: { name: string; id: string }; clamp?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-control bg-inlay px-4 py-3">
      {person ? <PersonInitials name={person.name} id={person.id} size="xs" className="mt-0.5 size-6 shrink-0" /> : null}
      <Said className={cn("min-w-0", clamp && "line-clamp-4")}>{text}</Said>
    </div>
  );
}

/** The open entry: her words on the left, what her year says about it on the right, ticked to draft from. */
export function Desk({ record, entry, words, onWords, about, rest, loading, grade, onGrade, last, ready, onNext, theirs = false }: {
  record: PerformanceReviewDto;
  entry: Entry;
  words: Words;
  onWords: (next: Words) => void;
  /** What the year holds about this entry; a draft with nothing ticked is written from these. */
  about: ReviewYearItemDto[];
  rest: readonly ReviewYearItemDto[];
  loading: boolean;
  grade: { grade: number; reason: string } | null;
  onGrade: (next: { grade: number; reason: string } | null) => void;
  last: boolean;
  ready: boolean;
  onNext: () => void;
  /** The manager writing about someone else. */
  theirs?: boolean;
}) {
  const t = useTranslations("reviews.Self");
  const reviews = useReviewsApi();
  const context = useWorkspaceContext();
  const ai = context.data?.capabilities.aiReviewDrafts === true;
  const [ticked, setTicked] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [missed, setMissed] = useState<"abstained" | "failed" | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { field.current?.focus({ preventScroll: true }); }, []);

  const drafted = words.citations.length > 0;
  const empty = !words.text.trim();
  const beside = loading ? [] : pairOf(about, rest);
  const shown = new Set(beside.map((item) => item.key));
  const others = once([...beside, ...rest]).filter((item) => !shown.has(item.key) && item.kind !== "evidence");
  // One list: the cards about this come first, and the rest follow them when asked for.
  const cards = more ? [...beside, ...others] : beside;
  const toggle = (key: string) => setTicked((keys) => keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);

  const draft = async () => {
    setDrafting(true);
    setMissed(null);
    try {
      const keys = ticked.length ? ticked : about.map((item) => item.key);
      const result = await reviews.draft(record.id, entry.kind, entry.id, keys.length ? keys : undefined);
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
    <div className={cn("grid gap-5 pb-7", entry.goal ? "lg:ps-[76px]" : "lg:ps-11")}>
      <div className="grid gap-3" aria-label={t("pick")} role="group">
        <div className="flex min-h-8 items-center justify-between gap-4">
          <h4 className="type-label font-semibold text-foreground">{t("pick")}</h4>
          {!loading && others.length ? (
            <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)}
              className="inline-flex items-center gap-1.5 rounded-control type-control-strong text-primary-ink outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {more ? t("less") : t("more", { count: others.length })}
              <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200", more && "rotate-180")} />
            </button>
          ) : null}
        </div>
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2"><Skeleton className="h-28 rounded-inset" /><Skeleton className="h-28 rounded-inset" /></div>
        ) : cards.length ? (
          // Many cards scroll together in their own height, so the place to write stays in view.
          <div className={cn("-m-1 p-1 transition-[height] duration-300 ease-out [interpolate-size:allow-keywords]", cards.length > 6 ? "h-[420px] overflow-y-auto" : "h-auto overflow-hidden")}>
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((item) => <YearPick key={item.key} item={item} selfId={record.subjectEmployeeId} selfName={record.subjectDisplayName} theirs={theirs} on={ticked.includes(item.key)} onToggle={() => toggle(item.key)} />)}
            </div>
          </div>
        ) : <p className="type-body text-foreground">{t("nothingAbout")}</p>}
      </div>

      {/* One place to write: the words, then what can be done with them along its foot. */}
      <div className="grid rounded-surface border border-input bg-field transition-colors focus-within:border-foreground/40">
        {drafting ? (
          <div role="status" aria-label={t("drafting")} className="grid min-h-36 content-start gap-3 px-5 py-5">
            <Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-10/12" /><Skeleton className="h-4 w-6/12" />
          </div>
        ) : (
          <Textarea ref={field} aria-label={entry.title} placeholder={entry.goal ? t("placeholderGoal") : t("placeholder")} value={words.text} voice="narrative"
            className={cn("min-h-36 resize-none border-0 bg-transparent px-5 py-4 focus-visible:ring-0", drafted && "duration-500 animate-in fade-in-0")}
            onChange={(event) => onWords({ text: event.target.value, citations: [] })} />
        )}
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
          {ai && (empty || drafted) ? (
            <Button variant="ai" disabled={drafting} onClick={() => void draft()}>
              {drafting ? <Spinner data-icon="inline-start" aria-hidden /> : <Sparkles data-icon="inline-start" aria-hidden />}{drafting ? t("drafting") : missed === "failed" ? t("tryAgain") : draftLabel}
            </Button>
          ) : null}
          {missed ? <span role="status" className="type-body text-foreground">{missed === "failed" ? t("couldntDraft") : t("tooLittle")}</span> : null}
          <div className="ms-auto flex items-center gap-2">
            {entry.goal ? <GradeChange item={entry.goal} value={grade} onChange={onGrade} /> : null}
            <Button variant={ready || empty ? "outline" : "default"} onClick={onNext}>{last ? t("done") : t("next")}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** How long a row takes to open or close, in ms. */
export const REVEAL = 260;

/** Opens its content downwards and closes it back up, keeping it on screen until it's closed. */
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  const [there, setThere] = useState(open);
  const [wide, setWide] = useState(open);
  const last = useRef(children);
  if (open) last.current = children;
  useEffect(() => {
    if (open) {
      setThere(true);
      // The closed height has to be painted once for the opening to move from it.
      let second = 0;
      const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setWide(true)); });
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
    }
    setWide(false);
    const timer = setTimeout(() => setThere(false), REVEAL);
    return () => clearTimeout(timer);
  }, [open]);
  if (!open && !there) return null;
  return (
    <div inert={!open} style={{ transitionDuration: `${REVEAL}ms` }}
      className={cn("grid transition-[grid-template-rows,opacity] ease-out", wide && open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      {/* The clip leaves room for the focus rings at its edges. */}
      <div className="-mx-1 min-h-0 overflow-hidden px-1">{open ? children : last.current}</div>
    </div>
  );
}

/** One thing from her year as a card to pick: who said it and when, their words, and a tick. */
function YearPick({ item, selfId, selfName, theirs, on, onToggle }: { item: ReviewYearItemDto; selfId: string; selfName: string; /** Read by the manager: the updates are the other person's. */ theirs: boolean; on: boolean; onToggle: () => void }) {
  const t = useTranslations("reviews.Self.from");
  const locale = useLocale();
  const day = dayMonth(item.at, locale);
  const mine = item.kind === "objective" || item.kind === "evidence";
  // What it is and whose, in words: nobody should have to guess what a card holds.
  const who = item.who ?? "";
  const head = item.kind === "feedback" ? t("feedback", { who, day })
    : item.kind === "praise" ? t("praise", { who, day })
      : item.kind === "peer" ? t("peer", { who, day })
        : item.kind === "objective" ? (theirs ? t("theirUpdate", { who: firstName(selfName), day }) : t("yourUpdate", { day }))
          : item.kind === "one-on-one" ? t("oneOnOne", { who: firstName(who), day })
            : item.kind === "private-note" ? t("note", { day }) : t("file", { day });
  const said = item.body?.trim();
  const Icon = KIND_ICON[YEAR_KIND[item.kind] ?? "goal"];
  return (
    // eslint-disable-next-line no-restricted-syntax -- each thing from her year is its own toggle, ticked to draft from
    <button type="button" aria-pressed={on} onClick={onToggle}
      className={cn("grid content-start gap-2.5 rounded-inset bg-inlay p-4 text-start outline-none transition-shadow duration-150 focus-visible:ring-2 focus-visible:ring-ring",
        on && "shadow-[inset_0_0_0_2px_var(--primary)]")}>
      <span className="flex items-center gap-2.5">
        {item.who || mine ? <PersonInitials name={item.who ?? selfName} id={item.who ? item.whoId : selfId} size="sm" className="shrink-0" />
          : <Icon aria-hidden className={cn("m-1.5 size-5 shrink-0", KIND_TEXT[YEAR_KIND[item.kind] ?? "goal"])} />}
        <span className="min-w-0 flex-1 truncate type-label text-foreground">{head}</span>
        <span aria-hidden className={cn("grid size-[22px] shrink-0 place-items-center rounded-full transition-colors duration-150",
          on ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--input)]")}>
          {on ? <Check className="size-3.5" /> : null}
        </span>
      </span>
      {said ? <Said as="span" className="line-clamp-3">{said}</Said> : item.title ? <span className="type-body text-foreground">{item.title}</span> : null}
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
      <div className="min-w-max max-sm:min-w-0 lg:min-w-0">
        <div style={template} className="grid items-end pb-2 max-sm:hidden" aria-hidden>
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
              <div style={template} role="radiogroup" aria-label={item.title} className="grid items-center max-sm:grid-cols-3! max-sm:gap-2 max-sm:pb-4">
                <span className="flex min-h-14 items-center gap-1.5 max-sm:col-span-full max-sm:min-h-10">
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
                    className={cn("group relative grid min-h-14 place-items-center rounded-control disabled:cursor-default max-sm:min-h-11 max-sm:px-1.5",
                      picked === level.value ? "max-sm:bg-primary max-sm:text-primary-foreground" : "max-sm:bg-inlay")}>
                    <span aria-hidden className="text-center type-meta-strong sm:hidden">{level.label}</span>
                    <span className={cn("grid size-[30px] max-sm:hidden place-items-center rounded-full transition-colors",
                      picked === level.value ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)] group-enabled:group-hover:bg-inlay")}>
                      {picked === level.value ? <Check className="size-4" /> : null}
                    </span>
                    {hers === level.value ? <TheirFace record={record} className="top-1.5 end-[calc(50%-26px)] max-sm:-top-2 max-sm:end-1" /> : null}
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

/** Her year overall: the scale's levels as one row of large choices; a level's meaning shows on hover. */
export function Overall({ record, readOnly, value, onPick, theirs }: { record: PerformanceReviewDto; readOnly: boolean; value: number | null; onPick: (value: number) => void; theirs?: number | null }) {
  const t = useTranslations("reviews.Self");
  return (
    <div className="grid gap-3">
      {/* eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning) */}
      <div role="radiogroup" aria-label={t("yourYearOverall")} className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
        {record.ratingScale.map((level) => (
          // eslint-disable-next-line no-restricted-syntax -- the rating scale keeps its own picker (DESIGN: choices whose options carry meaning)
          <button key={level.value} type="button" role="radio" aria-checked={value === level.value} disabled={readOnly} title={level.description ?? undefined} onClick={() => onPick(level.value)}
            className={cn("relative min-h-16 rounded-control px-2 py-2 text-center type-control-strong transition-colors disabled:cursor-default",
              value === level.value ? "bg-primary text-primary-foreground" : "bg-inlay text-foreground enabled:hover:shadow-[inset_0_0_0_1.5px_var(--border)]")}>
            {level.label}
            {theirs === level.value ? <TheirFace record={record} className="-top-2 end-2" /> : null}
          </button>
        ))}
      </div>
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
