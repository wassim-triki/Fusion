"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationFlagDto, PerformanceReviewDto, RatingScaleLevelDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ds/components/ui/popover";
import { Bell, X } from "@repo/ds/icons";
import { AsyncButton, Said, Section } from "@repo/ds/shell";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { useCalibrationLook, usePeerCommands, useReviewActions, useReviewYear, useReviewYearPicks } from "../../api/use-review-work";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { ColleaguePicker } from "../conversations/colleague-picker";
import { dayMonth, firstName } from "../year/year-words";
import { CalibratedOutcome } from "./calibrated-outcome";
import { GradeChange, gradeOf, gradeShare, names, planGrade, PotentialPick, useReviewDraftForm } from "./review-form";
import { aboutOf, Desk, EMPTY, EntryRow, GoalGlance, GoalRing, REVEAL, Overall, Ratings, WordsBlock, type Entry } from "./self-review";

/**
 * The manager's review (B-764's mirror): the same page as the person's self-review, from the other side. Goals with her
 * words and the grade; her answers as she sent them; his questions as entries that open into the same desk, with what her
 * year says beside the field; the rating grid and the overall with her own pick as her face; what's left and Send at the
 * foot. HR reads the same page.
 */
export function ManagerReview({ record, readOnly }: { record: PerformanceReviewDto; readOnly: boolean }) {
  const t = useTranslations("reviews.Manager");
  const tSelf = useTranslations("reviews.Self");
  const locale = useLocale();
  const { subject } = names(record);
  const her = { name: record.subjectDisplayName, id: record.subjectEmployeeId };
  const writer = record.lens === "Reviewer";
  const form = useReviewDraftForm(record, "manager");
  const year = useReviewYear(record.id, writer);
  const picks = useReviewYearPicks(record.id, writer && !readOnly);
  const look = useCalibrationLook(record.id, form.draft.overall, writer && !readOnly && record.calibrationEnabled);
  const actions = useReviewActions(record.id);

  const goals = record.items.filter((item) => item.kind === "Objective");
  const competencies = record.items.filter((item) => item.kind === "Competency");
  const hers = record.questions.filter((question) => question.audience === "Person");
  const entries: Entry[] = record.questions.filter((question) => question.audience === "Manager")
    .map((question) => ({ id: question.questionId, kind: "Question" as const, title: question.text }));
  const words = (entry: Entry) => form.draft.answers[entry.id] ?? EMPTY;
  const written = (entry: Entry) => Boolean(words(entry).text.trim());
  const selfIn = !record.selfAssessmentEnabled || record.state !== "SelfAssessment";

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
  const openEntry = (id: string) => { setOpen(id); setBring(`entry-${id}`); };

  const unanswered = entries.filter((entry) => !written(entry));
  const unrated = competencies.filter((item) => form.draft.ratings[item.itemId] == null);
  const ratingsLeft = unrated.length + (form.draft.overall == null ? 1 : 0);
  const ready = selfIn && unanswered.length === 0 && ratingsLeft === 0;
  const next = (from: string) => {
    const at = entries.findIndex((entry) => entry.id === from);
    const after = [...entries.slice(at + 1), ...entries.slice(0, at)].find((entry) => !written(entry));
    if (after) return openEntry(after.id);
    setOpen(null);
    if (ratingsLeft) setBring(unrated[0] ? `rate-${unrated[0].itemId}` : "overall");
  };
  const takeMeThere = () => (unanswered[0] ? openEntry(unanswered[0].id) : setBring(unrated[0] ? `rate-${unrated[0].itemId}` : "overall"));
  const send = () => form.send()
    .then(() => toast.success(record.calibrationEnabled ? t("sentToCalibration") : t("submitted", { name: subject })))
    .catch((error) => reportPerformanceFailure(error, t("couldntSend")));
  const remind = () => actions.nudge.mutateAsync("self")
    .then(() => toast.success(t("reminded", { name: subject })))
    .catch((error) => reportPerformanceFailure(error, t("couldntRemind")));

  const yearItems = useMemo(() => year.data ?? [], [year.data]);
  const grade = (item: (typeof goals)[number]) => form.draft.grades[item.itemId]?.grade ?? gradeOf(item, "manager");
  const due = record.schedule?.managerAssessmentDue ?? record.dueDate;
  const left = due ? Math.round((new Date(`${due.slice(0, 10)}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : null;
  const sentAt = record.managerAssessment?.submittedAt ?? null;
  const line = readOnly
    ? sentAt ? t("sentOn", { day: dayMonth(sentAt, locale) }) : record.reviewRoundName
    : !due ? record.reviewRoundName
      : left! > 0 ? tSelf("dueIn", { day: dayMonth(due, locale), left: left! }) : left === 0 ? tSelf("dueToday") : tSelf("wasDue", { day: dayMonth(due, locale) });

  return (
    <div className="mx-auto grid max-w-[1080px] gap-5 pb-10">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-1 pt-2">
        <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="xl" className="size-14" />
        <div className="grid min-w-0 gap-1.5">
          <h1 className="type-page-title text-foreground">{record.subjectDisplayName}</h1>
          <p className="type-body text-foreground">{line}</p>
        </div>
        <div className="ms-auto flex items-center gap-4">
          {writer && !readOnly ? (
            <span role="status" className="type-meta text-muted-foreground">
              {form.state === "saving" ? tSelf("saving") : form.state === "saved" ? tSelf("saved") : form.state === "failed" ? tSelf("notSaved") : null}
            </span>
          ) : null}
          {record.peerInputEnabled ? <Peers record={record} canAct={writer && !readOnly} /> : null}
        </div>
      </header>

      {goals.length ? (
        <Section title={t("goals")} meta={t("forTheYear", { grade: gradeShare(planGrade(goals, grade)) })}>
          {goals.map((item) => {
            const said = item.selfReflection?.trim();
            return (
              <article key={item.itemId} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2.5 border-t border-border py-4 first:border-t-0 max-sm:grid-cols-[56px_minmax(0,1fr)] max-sm:gap-x-4 max-sm:[&>:nth-child(3)]:col-start-2 max-sm:[&>:nth-child(3)]:justify-self-start">
                <GoalRing goal={item} grade={grade(item)} />
                <GoalGlance goal={item} grade={grade(item)} title={item.title} />
                <GradeChange item={item} readOnly={readOnly} value={form.draft.grades[item.itemId] ?? null}
                  onChange={(next) => form.change((d) => ({ ...d, grades: { ...d.grades, [item.itemId]: next } }))} />
                {said ? <div className="col-span-2 col-start-2 max-sm:col-span-1"><WordsBlock text={said} person={her} clamp /></div> : null}
              </article>
            );
          })}
        </Section>
      ) : null}

      {hers.length ? (
        <Section title={t("inTheirWords", { name: subject })}>
          {selfIn ? (
            // Pairs of equal cards; one left over takes the row.
            <div className="grid gap-3 sm:grid-cols-2">
              {hers.map((question) => (
                <article key={question.questionId} className="grid content-start gap-2 rounded-inset bg-inlay p-5 sm:odd:last:col-span-2">
                  <h3 className="type-subsection-title text-foreground">{question.text}</h3>
                  {question.selfAnswer?.trim() ? <Said>{question.selfAnswer.trim()}</Said> : <p className="type-body text-foreground">{tSelf("leftEmpty")}</p>}
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 py-2">
              <p className="type-body text-foreground">{t("notInYet", { name: subject })}</p>
              {writer && !readOnly ? (
                <AsyncButton variant="outline" pending={actions.nudge.isLoading} onClick={() => void remind()}>
                  <Bell data-icon="inline-start" aria-hidden />{t("remind", { name: subject })}
                </AsyncButton>
              ) : null}
            </div>
          )}
        </Section>
      ) : null}

      {entries.length ? (
        <Section title={writer ? t("yourWords", { name: subject }) : t("theirWords", { name: firstName(record.reviewerDisplayName) })}>
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} words={words(entry)} open={open === entry.id} readOnly={readOnly || !writer}
              onToggle={() => setOpen(open === entry.id ? null : entry.id)}>
              <Desk record={record} entry={entry} words={words(entry)} theirs
                onWords={(value) => form.change((d) => ({ ...d, answers: { ...d.answers, [entry.id]: value } }))}
                about={aboutOf(entry, picks.data, yearItems)} rest={yearItems} loading={year.isLoading || picks.isLoading}
                grade={null} onGrade={() => undefined}
                last={!entries.some((other) => other.id !== entry.id && !written(other))} ready={ready} onNext={() => next(entry.id)} />
            </EntryRow>
          ))}
        </Section>
      ) : null}

      {competencies.length ? (
        <Section title={t(readOnly ? "howTheyWorked" : "rateSkills", { name: subject })}
          meta={competencies.some((item) => item.selfRating != null) ? (
            <span className="inline-flex items-center gap-2"><PersonInitials name={her.name} id={her.id} size="xs" className="size-5" />{t("theirPick", { name: subject })}</span>
          ) : undefined}>
          <Ratings record={record} items={competencies} readOnly={readOnly} value={(id) => form.draft.ratings[id] ?? null}
            theirs={(id) => competencies.find((item) => item.itemId === id)?.selfRating ?? null}
            onPick={(id, value) => form.change((d) => ({ ...d, ratings: { ...d.ratings, [id]: value } }))} />
        </Section>
      ) : null}

      <Section id="overall" className="scroll-mt-24" title={t("overall", { name: subject })}
        meta={record.year?.lastResult?.label ? t("lastYear", { label: record.year.lastResult.label }) : undefined}>
        <div className="grid gap-4">
          <Overall record={record} readOnly={readOnly} value={form.draft.overall} theirs={record.selfAssessment?.overallRating ?? null}
            onPick={(value) => form.change((d) => ({ ...d, overall: value }))} />
          {look.data?.flag && !readOnly ? <CalibrationLook flag={look.data.flag} name={subject} rating={form.draft.overall} levels={record.ratingScale} /> : null}
          {record.potentialEnabled ? (
            <div className="grid gap-2 border-t border-border pt-4">
              <h3 className="type-label text-foreground">{t("potential", { name: subject })}</h3>
              <PotentialPick value={form.draft.potential} readOnly={readOnly} onPick={(p) => form.change((d) => ({ ...d, potential: p }))} />
            </div>
          ) : null}
        </div>
      </Section>
      {record.calibration ? <CalibratedOutcome record={record} /> : null}

      {writer && !readOnly ? (
        <div role="status" data-bottom-bar className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-surface bg-popover px-6 py-4 shadow-overlay max-2xl:pe-14">
          <p className="type-section-title text-foreground">
            {!selfIn ? t("waitingOn", { name: subject })
              : ready ? t("ready")
                : unanswered.length && ratingsLeft ? tSelf("leftBoth", { questions: unanswered.length, ratings: ratingsLeft })
                  : unanswered.length ? tSelf("leftQuestions", { count: unanswered.length }) : tSelf("leftRatings", { count: ratingsLeft })}
          </p>
          {!selfIn ? null : ready ? (
            <AsyncButton pending={form.sending} onClick={() => void send()}>
              {record.calibrationEnabled ? t("sendToCalibration") : t("submit")}
            </AsyncButton>
          ) : <Button variant="outline" onClick={takeMeThere}>{tSelf("takeMeThere")}</Button>}
        </div>
      ) : null}
    </div>
  );
}

/** Who was asked for a view: their faces, Remind while some haven't answered, and who is asked changed in place (D-40). */
function Peers({ record, canAct }: { record: PerformanceReviewDto; canAct: boolean }) {
  const t = useTranslations("reviews.Review");
  const actions = useReviewActions(record.id);
  const [nudged, setNudged] = useState(false);
  const people = record.peers?.people ?? [];
  const open = people.filter((p) => p.state === "Open");
  if (!people.length && !record.canChangePeers) return null;
  const remind = () => actions.nudge.mutateAsync("peers")
    .then(() => { setNudged(true); toast.success(t("nudgedPeers", { count: open.length })); })
    .catch((error) => reportPerformanceFailure(error, t("couldntNudge")));
  return (
    <div className="flex items-center gap-2">
      {people.length ? <AvatarStack names={people.map((p) => p.displayName)} ids={people.map((p) => p.employeeId)} size="sm" max={5} /> : null}
      {people.length ? <span className="me-2 type-body text-foreground">{t("peersIn", { answered: people.filter((p) => p.state === "Answered").length, count: people.length })}</span> : null}
      {canAct && open.length && !nudged ? (
        <AsyncButton size="sm" variant="outline" pending={actions.nudge.isLoading} title={t("remindSends")} onClick={() => void remind()}>
          <Bell data-icon="inline-start" aria-hidden />{open.length === 1 ? t("remind", { name: firstName(open[0]!.displayName) }) : t("remindThem", { count: open.length })}
        </AsyncButton>
      ) : null}
      {canAct && record.canChangePeers ? <ChangePeers record={record} /> : null}
    </div>
  );
}

/** Who is asked, as the manager changes it (D-40): Fusion's picks to start, up to five. */
function ChangePeers({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Review");
  const commands = usePeerCommands(record.id);
  const [open, setOpen] = useState(false);
  const people = record.peers?.people ?? [];
  const done = (state: string | null) => state === "Answered" || state === "Declined";
  const save = (ids: string[]) => commands.change.mutateAsync({ ids, version: record.version })
    .catch((error) => reportPerformanceFailure(error, t("couldntChangePeers")));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button size="sm" variant="ghost">{t("changeWho")}</Button></PopoverTrigger>
      <PopoverContent align="end" className="grid w-80 gap-3 p-4">
        <div className="flex items-baseline gap-2">
          <span className="type-label text-foreground">{t("whoIsAsked", { name: names(record).subject })}</span>
          <span className="ms-auto type-meta tabular-nums text-muted-foreground">{t("askedOfFive", { count: people.length })}</span>
        </div>
        <div className="grid gap-1.5">
          {people.map((p) => (
            <div key={p.employeeId} className="flex items-center gap-2.5">
              <PersonInitials name={p.displayName} id={p.employeeId} size="sm" />
              <span className="min-w-0 flex-1 truncate type-body text-foreground">{p.displayName}</span>
              {done(p.state) ? <span className="type-meta text-muted-foreground">{p.state === "Answered" ? t("answered") : t("declined")}</span> : (
                <button type="button" aria-label={t("remove", { name: p.displayName })} className="text-muted-foreground hover:text-foreground"
                  onClick={() => void save(people.filter((x) => x.employeeId !== p.employeeId).map((x) => x.employeeId))}>
                  <X aria-hidden className="size-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        {people.length < 5 ? (
          <ColleaguePicker value={null} placeholder={t("addSomeone")}
            exclude={[...people.map((p) => p.employeeId), record.subjectEmployeeId, record.reviewerEmployeeId]}
            onChange={(person) => void save([...people.map((p) => p.employeeId), person.employeeId])} />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/** Before sending, why Fusion's flag rules would take this review to calibration (D-185), as facts in the manager's own words. */
function CalibrationLook({ flag, name, rating, levels }: { flag: CalibrationFlagDto; name: string; rating: number | null; levels: RatingScaleLevelDto[] }) {
  const t = useTranslations("reviews.Review.look");
  const average = (value: number | null) => (value ?? 0).toFixed(1);
  const why = flag.kind === "ratesHigh" || flag.kind === "ratesLow"
    ? t(flag.kind, { manager: average(flag.managerAverage), everyone: average(flag.everyoneAverage) })
    : flag.kind === "moved"
      ? t("moved", { name, cycle: flag.lastCycle ?? "", label: levels.find((level) => level.value === flag.lastRating)?.label ?? "" })
      : t((flag.grade ?? 0) >= 0.8 ? "goalsHigh" : "goalsLow", { name, grade: gradeShare(flag.grade ?? 0), level: levels.find((level) => level.value === rating)?.label ?? "" });
  return (
    <p role="status" className="type-body">
      <span className="font-semibold text-warning">{t("label")}</span> <span className="text-foreground">{why}</span>
    </p>
  );
}
