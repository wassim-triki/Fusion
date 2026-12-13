"use client";

import { useParams } from "next/navigation";
import { useState, type ComponentType, type ReactNode } from "react";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationFlagDto, PerformanceReviewDto, RatingScaleLevelDto } from "@repo/api";
import { useRecentRecord } from "@repo/api/react";
import { cn, showStatus } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ds/components/ui/popover";
import { Briefcase, ClipboardList, Measurement, Scale as ScaleIcon, X } from "@repo/ds/icons";
import { AsyncButton, FlowSteps, PageContainer, EmptyPage, PagePermissionNotice, PageSkeleton, useBreadcrumbLabel } from "@repo/ds/shell";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { useReview } from "../../api/use-reviews";
import { useCalibrationLook, usePeerCommands, useReviewActions, useReviewYear } from "../../api/use-review-work";
import { RecordCycleScope, useWorkspaceContext } from "../../api/use-workspace";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { ContentUnavailable } from "../content-unavailable";
import { ColleaguePicker } from "../conversations/colleague-picker";
import { dayMonth, firstName, fullDay } from "../year/year-words";
import { CalibratedOutcome } from "./calibrated-outcome";
import { AdministratorView } from "./review-admin";
import { ReviewLetter } from "./review-letter";
import { Answer, GoalGradeRow, gradeShare, names, planGrade, PotentialPick, Scale, gradeOf, useReviewDraftForm, type Side } from "./review-form";
import { citationNumbers, ReviewYear } from "./review-year";

/**
 * One review as a page (H3): written beside the person's year. The person's self-review opens on empty answers with a
 * draft a click away (D-68); the manager's opens drafted from the year, each sentence citing its source; the released
 * result reads like a letter (D-73). HR keeps its operational view.
 */
export function ReviewPage() {
  const t = useTranslations("reviews.Review");
  const { reviewId } = useParams<{ reviewId: string }>();
  const context = useWorkspaceContext();
  const review = useReview(reviewId, Boolean(context.data));
  useRecentRecord("performance", review.data
    ? { label: t("recent", { name: review.data.subjectDisplayName }), kind: review.data.reviewRoundName, href: `/performance/reviews/${review.data.id}` }
    : null);
  useBreadcrumbLabel(reviewId, review.data?.subjectDisplayName);
  if (context.isLoading || (context.data && review.isLoading)) return <PageSkeleton rows={7} width="wide" label={t("loading")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (review.error) return <ContentUnavailable list="reviews" error={review.error} onRetry={review.refetch} />;
  if (!review.data) return <PagePermissionNotice title={t("unavailable")} description={t("unavailableDetail")} />;
  const record = review.data;
  return (
    <RecordCycleScope cycleId={record.cycleId}>
      <PageContainer width="wide">
        <ReviewFor record={record} />
      </PageContainer>
    </RecordCycleScope>
  );
}

function ReviewFor({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Review");
  if (record.lens === "Administrator") return <AdministratorView record={record} written={<WrittenReview record={record} side="manager" readOnly />} />;
  if (record.state === "Closed") return <EmptyPage headingLevel={1} title={t("closed")} description={record.closeReason ?? undefined} />;
  if (record.lens === "Subject") {
    if (record.state === "Finalized") return <ReviewLetter record={record} />;
    return <WrittenReview record={record} side="self" readOnly={!record.canEditSelfAssessment} />;
  }
  return <WrittenReview record={record} side="manager" readOnly={!record.canEditManagerAssessment} />;
}

/** The form with the year beside it, for the side writing it (or reading it once sent). */
function WrittenReview({ record, side, readOnly }: { record: PerformanceReviewDto; side: Side; readOnly: boolean }) {
  const t = useTranslations("reviews.Review");
  const locale = useLocale();
  const { subject, reviewer } = names(record);
  const self = side === "self";
  const year = useReviewYear(record.id, record.lens === "Subject" || record.lens === "Reviewer");
  const numbers = citationNumbers(year.data);
  const [cite, setCite] = useState<string | null>(null);
  const form = useReviewDraftForm(record, side);
  const goals = record.items.filter((i) => i.kind === "Objective");
  const competencies = record.items.filter((i) => i.kind === "Competency");
  const questions = record.questions.filter((q) => q.audience === (self ? "Person" : "Manager"));
  const selfIn = !record.selfAssessmentEnabled || record.state !== "SelfAssessment";
  // The manager writes against her words (D-185). Her questions and his are separate lists with no link between them,
  // so her answers sit together above his first answer, each under her own question, never paired by guess.
  const theirs = self ? [] : record.questions.filter((q) => q.audience === "Person" && q.selfAnswer?.trim())
    .map((q) => ({ name: subject, text: q.selfAnswer!.trim(), question: q.text }));
  const saidAt = (index: number) => (index === 0 ? theirs : undefined);
  const sources = self ? undefined : new Map((year.data ?? []).map((item) => [item.key, item]));
  const look = useCalibrationLook(record.id, form.draft.overall, !self && !readOnly && record.calibrationEnabled);
  const grade = (item: (typeof goals)[number]) => form.draft.grades[item.itemId]?.grade ?? gradeOf(item, side);

  const pick = (key: string) => {
    setCite(key);
    document.getElementById(`year-${key}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const send = () => form.send()
    .then(() => toast.success(self ? t("sentTo", { name: reviewer }) : t("reviewSent", { name: subject })))
    .catch((error) => reportPerformanceFailure(error, t("couldntSend")));

  const lastYear = record.year?.lastResult?.label;
  const pendingPeers = !self && record.peers ? record.peers.people.filter((p) => p.state === "Open").map((p) => p.displayName) : [];

  return (
    <div className="grid gap-4 pb-16">
      <ReviewHead record={record} side={side} readOnly={readOnly} onSend={send} sending={form.sending} saving={form.state} />
      {!self && !readOnly ? <WaitingOn record={record} /> : null}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_450px]">
        <div className="grid content-start gap-5">
          {goals.length ? (
            <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
              <SectionHead title={self ? t("yourGoals") : t("goals")} icon={Measurement} from={t("goalsFrom")}
                aside={self ? <><span className="text-[17px] font-semibold tabular-nums text-foreground">{gradeShare(planGrade(goals, grade))}</span> {t("forTheYear")}</>
                  : <>{t("weightedGrade")} <span className="text-[17px] font-semibold tabular-nums text-foreground">{gradeShare(planGrade(goals, grade))}</span></>} />
              <div>
                {goals.map((item) => (
                  <GoalGradeRow key={item.itemId} item={item} side={side} readOnly={readOnly} who={t("you")}
                    value={form.draft.grades[item.itemId] ?? null}
                    onChange={(next) => form.change((d) => ({ ...d, grades: { ...d.grades, [item.itemId]: next } }))} />
                ))}
              </div>
            </section>
          ) : null}
          {questions.length ? (
            <section className="grid gap-[22px] rounded-surface bg-card px-6 py-[22px]">
              <SectionHead title={t("inYourWords")} icon={ClipboardList} from={t("questionsFrom", { round: record.reviewRoundName })} />
              {questions.map((q, index) => (
                <Answer key={q.questionId} reviewId={record.id} question={q} readOnly={readOnly} numbers={self ? numbers : noNumbers} cite={cite} onCite={pick}
                  said={theirs.length ? saidAt(index) : undefined} sources={sources}
                  value={form.draft.answers[q.questionId] ?? { text: "", citations: [] }}
                  onChange={(next) => form.change((d) => ({ ...d, answers: { ...d.answers, [q.questionId]: next } }))}
                  draftLabel={self ? t("draftedFromYourYear") : t("draftedFromTheirYear", { name: subject })}
                  waitingLabel={!self && !selfIn ? t("draftsWhenSelfIsIn", { name: subject }) : undefined}
                  autoDraft={!self} />
              ))}
            </section>
          ) : null}
          {competencies.length ? (
            <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
              <SectionHead title={self ? t("howYouWorked") : t("howTheyWorked", { name: subject })} icon={Briefcase}
                from={record.subjectJobTitle ? t("competenciesFromJob", { job: record.subjectJobTitle }) : t("competenciesFrom")} />
              {competencies.map((item, index) => (
                <div key={item.itemId} className={cn("grid gap-2.5", index > 0 && "border-t border-border pt-3.5")}>
                  <div className="flex items-baseline gap-3">
                    <b className="text-sm font-semibold text-foreground">{item.title}</b>
                    {item.expectation ? null : item.description ? <span className="ms-auto text-end text-[13px] text-muted-foreground">{item.description}</span> : null}
                  </div>
                  {item.expectation ? (
                    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                      <div className="grid gap-0.5">
                        <span className="text-[12.5px] text-muted-foreground">{t("expectedAt", { level: item.expectation.level })}</span>
                        <span className="font-editorial text-[15px] leading-snug text-foreground">{item.expectation.text}</span>
                      </div>
                      {item.nextExpectation ? (
                        <div className="grid gap-0.5">
                          <span className="text-[12.5px] text-muted-foreground">{t("nextLevelAsks", { level: item.nextExpectation.level })}</span>
                          <span className="font-editorial text-[15px] leading-snug text-muted-foreground">{item.nextExpectation.text}</span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <Scale levels={record.ratingScale} label={item.title} readOnly={readOnly}
                    value={form.draft.ratings[item.itemId] ?? null}
                    onPick={(value) => form.change((d) => ({ ...d, ratings: { ...d.ratings, [item.itemId]: value } }))}
                    mine={!self && item.selfRating != null ? { value: item.selfRating, name: record.subjectDisplayName, id: record.subjectEmployeeId } : undefined} />
                </div>
              ))}
            </section>
          ) : null}
          <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px]">
            <SectionHead title={self ? t("yourYearOverall") : t("overall")} icon={ScaleIcon} from={t("scaleFrom")}
              aside={lastYear ? (self ? t("lastYearFrom", { name: reviewer, label: lastYear }) : t("lastYear", { label: lastYear })) : t("firstReview")} />
            <Scale levels={record.ratingScale} label={self ? t("yourYearOverall") : t("overall")} readOnly={readOnly}
              value={form.draft.overall} onPick={(value) => form.change((d) => ({ ...d, overall: value }))}
              mine={!self && record.selfAssessment?.overallRating != null ? { value: record.selfAssessment.overallRating, name: record.subjectDisplayName, id: record.subjectEmployeeId } : undefined} />
            {self ? <p className="type-meta text-muted-foreground">{t("ratingBeside", { name: reviewer })}</p> : null}
            {look.data?.flag && !readOnly ? <CalibrationLook flag={look.data.flag} name={subject} rating={form.draft.overall} levels={record.ratingScale} /> : null}
            {!self && record.potentialEnabled ? (
              <div className="grid gap-2 border-t border-border pt-3.5">
                <span className="text-sm font-semibold text-foreground">{t("potential", { name: subject })}</span>
                <PotentialPick value={form.draft.potential} readOnly={readOnly} onPick={(p) => form.change((d) => ({ ...d, potential: p }))} />
              </div>
            ) : null}
          </section>
          {!self && record.calibration ? <CalibratedOutcome record={record} /> : null}
        </div>
        <ReviewYear record={record} items={year.data} loading={year.isLoading} cite={cite} pendingPeers={pendingPeers}
          title={self ? t("yourYear") : t("theirYear", { name: subject })}
          since={t("since", { start: fullDay(record.periodStart, locale) })} />
      </div>
    </div>
  );
}

const noNumbers = new Map<string, number>();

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
    <p role="status" className="text-sm font-semibold">
      <span className="text-warning">{t("label")}</span> <span className="text-foreground">{why}</span>
    </p>
  );
}

/** A section's title with where it comes from under it, in the same place on every section (B-454). */
function SectionHead({ title, icon: Icon, from, aside }: { title: string; icon: ComponentType<{ className?: string }>; from: string; aside?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid min-w-0 gap-1">
        <h2 className="type-section-title text-foreground">{title}</h2>
        <span data-from className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground"><Icon aria-hidden className="size-3.5 shrink-0" />{from}</span>
      </div>
      {aside ? <span className="ms-auto shrink-0 text-sm text-muted-foreground">{aside}</span> : null}
    </div>
  );
}

/** The person's face, whose review it is, where it stands (D-67) and the one action. */
function ReviewHead({ record, side, readOnly, onSend, sending, saving }: {
  record: PerformanceReviewDto;
  side: Side;
  readOnly: boolean;
  onSend: () => Promise<unknown>;
  sending: boolean;
  saving: "idle" | "saving" | "saved" | "failed";
}) {
  const t = useTranslations("reviews.Review");
  const locale = useLocale();
  const actions = useReviewActions(record.id);
  const { subject, reviewer } = names(record);
  const self = side === "self";
  const schedule = record.schedule;
  const at = record.state === "SelfAssessment" ? "self" : record.state === "ManagerAssessment" ? "manager" : record.state === "Calibration" || record.state === "ReadyToFinalize" ? "calibration" : "results";
  // Each step says who holds it: "With Yasmine" while it's theirs, their name once it's behind, HR for calibration (D-67).
  const holder = (key: string, name: string) => (at === key ? t("steps.with", { name }) : name);
  const steps = [
    ...(record.selfAssessmentEnabled ? [{ key: "self", label: self ? t("steps.yourSelf") : t("steps.self", { name: subject }), detail: self || at === "self" ? holder("self", subject) : schedule?.selfAssessmentDue ? dayMonth(schedule.selfAssessmentDue, locale) : undefined }] : []),
    ...(record.peerInputEnabled ? [{ key: "peers", label: t("steps.peers"), detail: undefined }] : []),
    { key: "manager", label: self ? t("steps.theirReview", { name: reviewer }) : t("steps.you"), detail: self ? holder("manager", reviewer) : schedule?.managerAssessmentDue ? dayMonth(schedule.managerAssessmentDue, locale) : undefined },
    ...(record.calibrationEnabled ? [{ key: "calibration", label: t("steps.calibration"), detail: t("steps.hr") }] : []),
    { key: "results", label: t("steps.results"), detail: undefined },
  ];
  const current = Math.max(0, steps.findIndex((s) => s.key === at));
  const sentOn = record.selfAssessment?.submittedAt ? dayMonth(record.selfAssessment.submittedAt, locale) : null;
  const due = schedule?.selfAssessmentDue ?? record.dueDate;
  const left = due ? Math.round((new Date(`${due.slice(0, 10)}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : null;
  // The line under the title: the round and when it's due, or when it went to the manager.
  const sub = self
    ? readOnly
      ? t("subSent", { round: record.reviewRoundName, name: reviewer, day: sentOn ?? "" })
      : due ? t("subDue", { round: record.reviewRoundName, day: dayMonth(due, locale), left: Math.max(0, left ?? 0) }) : record.reviewRoundName
    : record.dueDate ? t("dueSaved", { day: dayMonth(record.dueDate, locale), saved: saving }) : record.reviewRoundName;

  let action: ReactNode = null;
  if (self && !readOnly) {
    action = (
      <AsyncButton pending={sending} onClick={() => void onSend()}>
        <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="xs" className="size-[22px]" />
        {t("sendTo", { name: reviewer })}
      </AsyncButton>
    );
  } else if (self && record.canTakeBack) {
    action = (
      <AsyncButton variant="outline" pending={actions.takeBack.isLoading}
        onClick={() => void actions.takeBack.mutateAsync(undefined).then(() => toast.success(t("takenBack"))).catch((error) => reportPerformanceFailure(error, t("couldntTakeBack")))}>
        <X data-icon="inline-start" aria-hidden />
        {t("takeItBack")}
      </AsyncButton>
    );
  } else if (!self && !readOnly) {
    action = (
      <AsyncButton pending={sending} disabled={record.state === "SelfAssessment"} title={record.state === "SelfAssessment" ? t("afterSelfReview", { name: subject }) : undefined}
        onClick={() => void onSend()}>
        {record.calibrationEnabled ? t("sendToCalibration") : t("submitReview")}
      </AsyncButton>
    );
  }
  const saveWord = saving === "saving" ? t("saving") : saving === "saved" ? t("saved") : null;

  return (
    <div className="grid gap-5 pt-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {self ? null : <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="xl" className="size-[52px]" />}
        <div className="grid min-w-0 gap-1">
          <h1 className="type-narrative text-[30px] font-medium leading-tight text-foreground">{self ? t("yourSelfReview") : record.subjectDisplayName}</h1>
          <span className="type-label font-semibold text-foreground">{sub}</span>
        </div>
        <div className="ms-auto flex items-center gap-4">
          {self && !readOnly ? <span role="status" className="min-w-12 text-end text-[13px] text-muted-foreground">{saveWord}</span> : null}
          {action}
        </div>
      </div>
      <FlowSteps className="max-w-[640px]" label={t("whereItStands")} current={current} steps={steps.map(({ label, detail }) => ({ label, detail }))} />
    </div>
  );
}

/**
 * What the manager's review still waits on (D-60), as two small cards above the review: the self-review and the
 * colleagues asked about the person, each saying who is waited on and what its button sends (B-464); who is asked
 * changes until the review is in (D-40).
 */
function WaitingOn({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Review");
  const locale = useLocale();
  const actions = useReviewActions(record.id);
  const [nudged, setNudged] = useState<Set<string>>(new Set());
  const { subject } = names(record);
  const selfOpen = record.selfAssessmentEnabled && record.state === "SelfAssessment";
  const people = record.peers?.people ?? [];
  const open = people.filter((p) => p.state === "Open");
  const answered = people.filter((p) => p.state === "Answered").length;
  const openNames = open.map((p) => firstName(p.displayName));
  const nudge = (who: "self" | "peers") => actions.nudge.mutateAsync(who)
    .then(() => { setNudged((n) => new Set([...n, who])); showStatus(who === "self" ? t("nudgedOne", { name: subject }) : t("nudgedPeers", { count: open.length })); })
    .catch((error) => reportPerformanceFailure(error, t("couldntNudge")));
  if (!selfOpen && !record.peerInputEnabled) return null;
  return (
    <section aria-label={t("waitingOn")} className="flex flex-wrap gap-2.5">
      {selfOpen ? (
        <div className="flex items-center gap-3 rounded-inset bg-card py-2.5 pe-3 ps-3.5">
          <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="md" />
          <div className="grid">
            <b className="text-[13.5px] font-semibold text-foreground">{t("selfReviewOf", { name: subject })}</b>
            <span className="text-[13px] text-muted-foreground">{record.schedule?.selfAssessmentDue ? t("writingDue", { day: dayMonth(record.schedule.selfAssessmentDue, locale) }) : t("writing")}</span>
          </div>
          {nudged.has("self") ? <span className="text-[13px] text-muted-foreground">{t("nudgedToday")}</span> : (
            <AsyncButton size="sm" variant="outline" pending={actions.nudge.isLoading} title={t("remindSends")} onClick={() => void nudge("self")}>
              {t("remind", { name: subject })}
            </AsyncButton>
          )}
        </div>
      ) : null}
      {record.peerInputEnabled ? (
        <div className="flex items-center gap-3 rounded-inset bg-card py-2.5 pe-3 ps-3.5">
          {people.length ? <AvatarStack names={(open.length ? open : people).map((p) => p.displayName)} size="md" max={3} /> : null}
          <div className="grid min-w-0">
            <b className="text-[13.5px] font-semibold text-foreground">{people.length ? t("peersAnswered", { answered, count: people.length, name: subject }) : t("nobodyAsked", { name: subject })}</b>
            {people.length ? <span className="max-w-72 truncate text-[13px] text-muted-foreground">{open.length ? t("stillToAnswer", { names: openNames.join(", ") }) : t("allAnswered")}</span> : null}
          </div>
          {open.length && !nudged.has("peers") ? (
            <AsyncButton size="sm" variant="outline" pending={actions.nudge.isLoading} title={t("remindSends")} onClick={() => void nudge("peers")}>
              {open.length === 1 ? t("remind", { name: openNames[0]! }) : t("remindThem", { count: open.length })}
            </AsyncButton>
          ) : null}
          {nudged.has("peers") ? <span className="text-[13px] text-muted-foreground">{t("nudgedToday")}</span> : null}
          {record.canChangePeers ? <ChangePeers record={record} /> : null}
        </div>
      ) : null}
    </section>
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
          <span className="text-sm font-semibold text-foreground">{t("whoIsAsked", { name: names(record).subject })}</span>
          <span className="ms-auto text-xs tabular-nums text-muted-foreground">{t("askedOfFive", { count: people.length })}</span>
        </div>
        <div className="grid gap-1.5">
          {people.map((p) => (
            <div key={p.employeeId} className="flex items-center gap-2.5">
              <PersonInitials name={p.displayName} id={p.employeeId} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.displayName}</span>
              {p.source === "Fusion" ? <span className="text-xs text-muted-foreground">{t("pickedByFusion")}</span> : null}
              {done(p.state) ? <span className="text-xs text-muted-foreground">{p.state === "Answered" ? t("answered") : t("declined")}</span> : (
                <button type="button" aria-label={t("remove", { name: p.displayName })} title={t("remove", { name: firstName(p.displayName) })} className="text-muted-foreground hover:text-foreground"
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

