"use client";

import { WorkspaceSkeleton } from "@/shell/workspace-skeletons";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { ReviewsWorkspaceDto, ReviewsWorkspaceOwnDto, ReviewsWorkspaceSessionDto, ReviewsWorkspaceTeamRowDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton, PageContainer, PageHeader, StatusBadge } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { toast } from "@repo/ds/toast";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { ArrowRight, Bell, Check, Download, Pencil } from "@repo/ds/icons";
import { useSelectedCycleId } from "../../api/use-workspace";
import { useDownloadReviewPdf, useRemindSelfReviews, useReviewsWorkspace } from "../../api/use-review-work";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { ContentUnavailable } from "../content-unavailable";
import { formatDate } from "../../lib";
import { calibrationHref, peerRequestHref, reviewHref, withCycle } from "@/lib/performance-routes";
import { DueChip, ProgressRing, ReviewSection, StageTrack, dayLabel, dueIn, type Step } from "./review-parts";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { useSay } from "@repo/ds/lib/say";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import type { Say } from "@/i18n/say";

/**
 * Reviews (boards 01–02, 18): the person's own review and the ones they write, for HR as for everyone (B-838). A review
 * ready to write leads, then their own. The company's reviews are on the Year page.
 */
export function ReviewsWorkspace() {
  const cycleId = useSelectedCycleId();
  const query = useReviewsWorkspace(cycleId);
  if (query.error) return <ContentUnavailable error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <WorkspaceSkeleton />;
  return <Workspace data={query.data} />;
}

function Workspace({ data }: { data: ReviewsWorkspaceDto }) {
  const t = useTranslations("reviews.Workspace");
  const headlineWords = useSay("reviews.headline");
  const format = useFormat();
  // A review ready to write comes first, then one's own.
  const ownIsLead = data.own !== null && !data.toWrite.some((row) => row.nextAction === "WriteReview");
  const writes = data.toWrite.length > 0;
  // The next review has its own card and the ones not in yet are faces below, so the table is what's left.
  const next = nextToWrite(data.toWrite);
  const listed = data.toWrite.filter((row) => row.reviewStep !== "Waiting" && row !== next);

  return (
    <PageContainer width="wide">
      <PageHeader className="mb-4"
        title={t("reviews")}
        size="display"
        description={writes ? undefined : headline(data.own, headlineWords, format.locale)}
        actions={writes ? <RoundDue rows={data.toWrite} /> : null}
      />

      <div className="space-y-10">
        {/* HR checks ratings from the Year page; anyone else who calibrates has their way in here. */}
        {data.canAdminister ? null : data.sessions.map((session) => <SessionLead key={session.roundId} session={session} cycleId={data.cycleId} />)}
        <div data-tour={PERFORMANCE_SPOTS.reviewsLead} className="empty:hidden">
          {ownIsLead && data.own ? (writingOwn(data.own) && data.year
            ? <SelfReviewStart own={data.own} year={data.year} cycleId={data.cycleId} />
            : <OwnReviewCard own={data.own} cycleName={data.cycleName} cycleId={data.cycleId} />) : null}
        </div>
        {!data.own && data.notIncluded ? <NotIncluded data={data} /> : null}
        {!data.own && !data.notIncluded && !writes && data.askedOfYou.length === 0 ? (
          <NotOpenYet data={data} />
        ) : null}
        {ownIsLead && data.own && writingOwn(data.own) && data.year?.writers.length ? <WroteToYou writers={data.year.writers} /> : null}
        {ownIsLead && data.own && !writingOwn(data.own) && data.own.state !== "Finalized" && data.year ? <YearFacts data={data} /> : null}

        {writes ? (
          <div data-tour={PERFORMANCE_SPOTS.reviewsTeam} className="grid gap-6">
            <div className={cn("grid items-stretch gap-6", data.own && !ownIsLead && "lg:grid-cols-2")}>
              <NextReview rows={data.toWrite} cycleId={data.cycleId} />
              {data.own && !ownIsLead ? <OwnReview own={data.own} cycleId={data.cycleId} /> : null}
            </div>
            {listed.length ? <TeamTable rows={listed} cycleId={data.cycleId} title={t("yourTeam")} /> : null}
            <WaitingFor rows={data.toWrite.filter((row) => row.reviewStep === "Waiting")} cycleId={data.cycleId} />
          </div>
        ) : null}
        <BottomRow data={data} ownIsLead={ownIsLead} />
      </div>
    </PageContainer>
  );
}

function headline(own: ReviewsWorkspaceOwnDto | null, say: Say, locale: string): string | undefined {
  if (own && own.state === "SelfAssessment" && own.selfAssessmentEnabled)
    return say("selfDue", { round: own.roundName, day: dayLabel(own.selfAssessmentDue, locale) });
  return own?.roundName;
}

/** The round and when reviews are due, at the page's right (D-185). */
function RoundDue({ rows }: { rows: ReviewsWorkspaceTeamRowDto[] }) {
  const format = useFormat();
  const t = useTranslations("reviews.RoundDue");
  const due = rows.find((r) => r.managerDue)?.managerDue ?? null;
  return <p className="type-label font-semibold text-foreground">{due ? t("roundDue", { round: rows[0]!.roundName, day: dayLabel(due, format.locale) }) : rows[0]!.roundName}</p>;
}

// ── The person's own review (board 01) ────────────────────────────────────────────

function ownSteps(own: ReviewsWorkspaceOwnDto, reviewer: string): Step[] {
  const order = ["SelfAssessment", "ManagerAssessment", "Calibration", "ReadyToFinalize", "Finalized"];
  const at = order.indexOf(own.state);
  const state = (index: number): Step["state"] => (index < at ? "done" : index === at ? (own.daysLate > 0 ? "late" : "current") : "todo");
  const steps: Step[] = [];
  if (own.selfAssessmentEnabled) steps.push({ label: "Your self-review", detail: `Due ${dayLabel(own.selfAssessmentDue)}`, state: state(0) });
  steps.push({ label: `${firstName(reviewer)}'s assessment`, detail: `Due ${dayLabel(own.managerAssessmentDue)}`, state: state(1) });
  if (own.calibrationEnabled) steps.push({ label: "Calibration", detail: "HR", state: state(2) });
  steps.push({ label: "Your result", detail: own.state === "Finalized" ? `Released ${formatDate(own.finalizedAt?.slice(0, 10))}` : "Released by HR", state: own.state === "Finalized" ? "done" : "todo" });
  return steps;
}

const writingOwn = (own: ReviewsWorkspaceOwnDto) => own.state === "SelfAssessment" && own.selfAssessmentEnabled;

/** The self-review to write (B-764): when it's due and the one button, beside her goals as they stand. */
function SelfReviewStart({ own, year, cycleId }: { own: ReviewsWorkspaceOwnDto; year: NonNullable<ReviewsWorkspaceDto["year"]>; cycleId: string | null }) {
  const t = useTranslations("reviews.SelfStart");
  const format = useFormat();
  const due = own.selfAssessmentDue ?? own.dueDate;
  const started = own.sections.objectivesDone + own.sections.competenciesDone + own.sections.questionsDone > 0;
  return (
    <section aria-label={t("title")} className={cn("grid gap-x-10 gap-y-6 rounded-surface bg-card p-surface", year.goals.length && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]")}>
      <div className="grid content-center justify-items-start gap-1.5">
        <h2 className="type-page-title text-foreground">{t("title")}</h2>
        <p className="type-body text-foreground">
          {due ? (own.daysLate > 0 ? t("wasDue", { day: format.date(due.slice(0, 10)) }) : t("due", { day: format.date(due.slice(0, 10)) })) : own.roundName}
        </p>
        <Button asChild className="mt-4">
          <Link href={withCycle(reviewHref(own.reviewId), cycleId)}><Pencil className="size-4" aria-hidden />{started ? t("continue") : t("start")}</Link>
        </Button>
      </div>
      {year.goals.length ? (
        <GoalsSoFar goals={year.goals} />
      ) : null}
    </section>
  );
}

/** Her goals as they stand, beside what there is to do about them. */
function GoalsSoFar({ goals }: { goals: NonNullable<ReviewsWorkspaceDto["year"]>["goals"] }) {
  const t = useTranslations("reviews.SelfStart");
  return (
    <ul aria-label={t("yourGoals")} className="grid content-center gap-3">
      {goals.map((goal) => (
        <li key={goal.objectiveId} className="flex items-center gap-4">
          <ProgressRing value={goal.progress} size={44} tone={goal.status === "AtRisk" || goal.status === "OffTrack" ? "warning" : "success"} />
          <span className="type-narrative text-foreground">{goal.title}</span>
        </li>
      ))}
    </ul>
  );
}

/** Reviews before any has opened (D-192): the menu always has the page, so it shows what the review will be about. */
function NotOpenYet({ data }: { data: ReviewsWorkspaceDto }) {
  const t = useTranslations("reviews.NotOpenYet");
  const format = useFormat();
  const goals = data.year?.goals ?? [];
  // Reviews can be open without them: HR who isn't reviewed and reviews nobody.
  const open = data.rounds.some((round) => round.state !== "Draft");
  const title = open ? t("nothingForYou") : t("title");
  return (
    <section aria-label={title} className={cn("grid gap-x-10 gap-y-6 rounded-surface bg-card p-surface", goals.length && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]")}>
      <div className="grid content-center justify-items-start gap-1.5">
        <h2 className="type-page-title text-foreground">{title}</h2>
        {!open && data.cycleName && data.cycleEnd ? <p className="type-body text-foreground">{t("yearEnds", { year: data.cycleName, day: format.date(data.cycleEnd) })}</p> : null}
        <Button asChild variant="outline" className="mt-4"><Link href={withCycle("/goals", data.cycleId)}>{t("seeGoals")}</Link></Button>
      </div>
      {goals.length ? <GoalsSoFar goals={goals} /> : null}
    </section>
  );
}

/** Who wrote to her this year, as faces and one line: what her self-review can draw on. */
function WroteToYou({ writers }: { writers: { employeeId: string; displayName: string }[] }) {
  const t = useTranslations("reviews.SelfStart");
  const format = useFormat();
  const first = writers.map((writer) => firstName(writer.displayName));
  const shown = first.length > 4 ? [...first.slice(0, 3), t("others", { count: first.length - 3 })] : first;
  const list = new Intl.ListFormat(format.locale, { type: "conjunction" }).format(shown);
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-surface bg-card px-7 py-5">
      <AvatarStack names={writers.map((w) => w.displayName)} ids={writers.map((w) => w.employeeId)} size="sm" />
      <p className="type-body text-foreground">{t("wroteToYou", { names: list })}</p>
    </section>
  );
}

function OwnReviewCard({ own, cycleName, cycleId }: { own: ReviewsWorkspaceOwnDto; cycleName: string | null; cycleId: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.OwnReviewCard");
  const parts = useSay("reviews.parts");
  const writing = own.state === "SelfAssessment" && own.selfAssessmentEnabled;
  const released = own.state === "Finalized";
  const title = released ? (own.finalRatingLabel ?? t("yourResultIsReleased"))
    : writing ? t("selfAssessment", { selfAssessmentDue: dueIn(own.selfAssessmentDue, parts) })
    : t(own.state === "Calibration" || own.state === "ReadyToFinalize" ? "hasWrittenYourReview" : "isWritingYourReview", { reviewerName: firstName(own.reviewerName) });
  const action = released ? (own.acknowledgedAt ? t("readYourReview") : t("readAndAcknowledge"))
    : writing ? (own.sections.objectivesDone + own.sections.competenciesDone + own.sections.questionsDone > 0 ? t("continueSelfAssessment") : t("startSelfAssessment"))
    : t("openYourReview");
  // Amber is the one decision (start, continue, acknowledge); a read-only review keeps a quiet button.
  const decision = writing || (released && !own.acknowledgedAt);
  return (
    <section aria-label={t("yourReview")} className="rounded-surface bg-card p-surface">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="type-meta text-muted-foreground">{t("your", { toLowerCase: own.roundName.toLowerCase() })}{cycleName ? ` · ${cycleName}` : ""}</p>
          <h2 className="mt-1.5 type-page-title text-foreground">{title}</h2>
          <p className="mt-1 type-meta text-muted-foreground">
            {t("reviewsYouCovers", { reviewerName: own.reviewerName, periodStart: format.range(own.periodStart, own.periodEnd) })}
          </p>
        </div>
        <Button asChild variant={decision ? "default" : "outline"}>
          <Link href={withCycle(reviewHref(own.reviewId), cycleId)}>{decision ? <Pencil className="size-4" aria-hidden /> : null}{action}</Link>
        </Button>
      </div>
      {released ? (
        // The process is over: the result leads and the stages recede to one line.
        <p className="mt-4 type-meta text-muted-foreground">
          {t("released", { formatDate: format.date(own.finalizedAt?.slice(0, 10)) })}{own.acknowledgedAt ? " " + t("youAcknowledgedIt", { formatDate: format.date(own.acknowledgedAt.slice(0, 10)) }) : ""}
        </p>
      ) : (
        <StageTrack className="mt-6" label={t("yourReviewsStages")} steps={ownSteps(own, own.reviewerName)} />
      )}
      {writing ? (
        <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <SectionTile label={t("objectives")} done={own.sections.objectivesDone} total={own.sections.objectives} />
          <SectionTile label={t("competencies")} done={own.sections.competenciesDone} total={own.sections.competencies} />
          <SectionTile label={t("questions")} done={own.sections.questionsDone} total={own.sections.questions} />
          {own.peers ? (
            <div className="rounded-surface bg-card p-4">
              <p className="type-meta text-muted-foreground">{t("peersAsked")}</p>
              {own.peers.asked.length ? (
                <>
                  <p className="mt-2 flex items-center gap-2"><AvatarStack names={own.peers.asked} size="xs" /><span className="type-label tabular-nums">{own.peers.asked.length}</span></p>
                </>
              ) : <p className="mt-2 type-meta text-muted-foreground">{t("nobodyAsked", { reviewerName: firstName(own.reviewerName) })}</p>}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function SectionTile({ label, done, total }: { label: string; done: number; total: number }) {
  const t = useTranslations("reviews.SectionTile");
  if (total === 0) return null;
  return (
    <div className="rounded-surface bg-card p-4">
      <p className="type-meta text-muted-foreground">{label}</p>
      <p className="mt-2"><span className="type-label tabular-nums text-foreground">{done}</span> <span className="type-meta text-muted-foreground">{t("of", { total })}</span></p>
      <div className="mt-2.5 flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => <span key={i} className={cn("h-1 flex-1 rounded-full", i < done ? "bg-success" : "bg-inlay")} />)}
      </div>
    </div>
  );
}

/** What the review will draw on, as one line of figures beside the person's own review (no tiles, no icons). */
function YearFacts({ data }: { data: ReviewsWorkspaceDto }) {
  const t = useTranslations("reviews.YearFacts");
  const year = data.year!;
  const facts = [
    { value: year.planProgress === null ? "–" : `${Math.round(year.planProgress)}%`, label: (year.objectives === 1 ? t("planProgressObjective", { objectives: year.objectives }) : t("planProgressObjectives", { objectives: year.objectives })) },
    { value: String(year.feedback), label: t("feedbackReceived") },
    { value: String(year.praise), label: "praise" },
    { value: String(year.oneOnOnes), label: t("n11sHeld") },
  ];
  return (
    <ReviewSection id="year" title={t("yourYearAlreadyInThe")}>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline gap-2">
            <dt className="sr-only">{fact.label}</dt>
            <dd className="type-metric text-foreground">{fact.value}</dd>
            <span aria-hidden className="type-meta text-muted-foreground">{fact.label}</span>
          </div>
        ))}
      </dl>
    </ReviewSection>
  );
}

function NotIncluded({ data }: { data: ReviewsWorkspaceDto }) {
  const t = useTranslations("reviews.NotIncluded");
  const excluded = data.notIncluded!;
  return (
    <section className="rounded-surface bg-card p-surface">
      <h2 className="type-panel-title text-foreground">{t("youreNotInThe", { roundName: excluded.roundName })}</h2>
      {excluded.reason ? <p className="mt-1 type-body-secondary text-muted-foreground">{excluded.reason}</p> : null}
    </section>
  );
}

// ── Reviewer (board 02) ───────────────────────────────────────────────────────────

const nextToWrite = (rows: ReviewsWorkspaceTeamRowDto[]) => {
  const ready = rows.filter((row) => row.nextAction === "WriteReview");
  return ready.find((row) => row.reviewStep === "ReadyToWrite") ?? ready[0] ?? null;
};

/** One thing to do, with the face it's about: the card on both sides of the page's top. */
function FaceCard({ person, title, line, action }: { person: { name: string; id: string }; title: string; line: string; action: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-surface bg-card p-surface">
      <PersonInitials name={person.name} id={person.id} size="xl" className="size-14 shrink-0" />
      <div className="grid min-w-48 flex-1 gap-1">
        <h2 className="type-section-title text-foreground">{title}</h2>
        <p className="type-body text-foreground">{line}</p>
      </div>
      {action}
    </section>
  );
}

/** The one review to write next; with none ready, where they stand. */
function NextReview({ rows, cycleId }: { rows: ReviewsWorkspaceTeamRowDto[]; cycleId: string | null }) {
  const t = useTranslations("reviews.NextReview");
  const next = nextToWrite(rows);
  if (!next) {
    const sent = rows.filter((row) => row.reviewStep === "Submitted" || row.reviewStep === "Released").length;
    return (
      <section className="flex items-center rounded-surface bg-card p-surface">
        <h2 className="type-section-title text-foreground">{sent === rows.length ? t("allSent") : t("nothingYet")}</h2>
      </section>
    );
  }
  const name = firstName(next.subjectDisplayName);
  const line = next.reviewStep === "Writing" ? t("started")
    : next.selfStep === "Submitted" ? t("selfIn") : t("ready");
  return (
    <FaceCard person={{ name: next.subjectDisplayName, id: next.subjectEmployeeId }} title={t("title", { name })} line={line}
      action={(
        <Button asChild>
          <Link href={withCycle(reviewHref(next.reviewId), cycleId)}>
            <Pencil data-icon="inline-start" aria-hidden />{next.reviewStep === "Writing" ? t("continue") : t("write")}
          </Link>
        </Button>
      )} />
  );
}

/** The reader's own review, beside the ones they write. */
function OwnReview({ own, cycleId }: { own: ReviewsWorkspaceOwnDto; cycleId: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.OwnCompact");
  const writing = writingOwn(own);
  return (
    <FaceCard person={{ name: own.reviewerName, id: own.reviewerEmployeeId }}
      title={writing ? t("yourSelfReview") : t("yourOwnReview")}
      line={writing ? t("forReviewer", { name: firstName(own.reviewerName), day: dayLabel(own.selfAssessmentDue, format.locale) })
        : own.state === "Finalized" ? t("released") : t("isWriting", { name: firstName(own.reviewerName) })}
      action={<Button variant="outline" asChild><Link href={withCycle(reviewHref(own.reviewId), cycleId)}>{writing ? t("start") : t("open")}</Link></Button>} />
  );
}

/** Everyone whose self-review isn't in: their faces, one date, one reminder for all or one for a person. */
function WaitingFor({ rows, cycleId }: { rows: ReviewsWorkspaceTeamRowDto[]; cycleId: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.WaitingFor");
  const remind = useRemindSelfReviews();
  const [reminded, setReminded] = useState<string[]>([]);
  const [sending, setSending] = useState<string[]>([]);
  if (rows.length === 0) return null;
  const left = rows.filter((row) => !reminded.includes(row.reviewId));
  const due = rows[0]!.dueDate;
  const sameDay = rows.every((row) => row.dueDate === due);
  const send = async (ids: string[]) => {
    setSending(ids);
    try {
      await remind.mutateAsync(ids);
      setReminded((before) => [...before, ...ids]);
      const only = ids.length === 1 ? rows.find((row) => row.reviewId === ids[0]) : undefined;
      toast.success(only ? t("remindedOne", { name: firstName(only.subjectDisplayName) }) : t("remindedAll", { count: ids.length }));
    } catch (error) {
      reportPerformanceFailure(error, t("couldntRemind"));
    }
  };
  return (
    <ReviewSection id="waiting" title={t("title", { count: rows.length })}
      aside={(
        <span className="flex flex-wrap items-center justify-end gap-4">
          {sameDay && due ? <span className="type-body text-foreground">{rows.some((row) => row.daysLate > 0) ? t("wasDue", { day: dayLabel(due, format.locale) }) : t("due", { day: dayLabel(due, format.locale) })}</span> : null}
          {left.length > 1 ? (
            <AsyncButton size="sm" variant="outline" pending={remind.isLoading && sending.length > 1} disabled={remind.isLoading} onClick={() => void send(left.map((row) => row.reviewId))}>
              <Bell data-icon="inline-start" aria-hidden />{t("remindAll", { count: left.length })}
            </AsyncButton>
          ) : null}
        </span>
      )}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => {
          const done = reminded.includes(row.reviewId);
          return (
            <li key={row.reviewId} className="flex items-center gap-3 rounded-inset bg-inlay py-2.5 ps-3.5 pe-2">
              <PersonInitials name={row.subjectDisplayName} id={row.subjectEmployeeId} size="md" className="shrink-0" />
              <div className="min-w-0 flex-1">
                <Link href={withCycle(reviewHref(row.reviewId), cycleId)} className="block truncate type-label font-semibold text-foreground hover:underline">{row.subjectDisplayName}</Link>
                {sameDay ? null : <p className="type-body text-foreground">{t(row.daysLate > 0 ? "wasDue" : "due", { day: dayLabel(row.dueDate, format.locale) })}</p>}
              </div>
              {done ? <span className="grid size-8 place-items-center text-success"><Check role="img" aria-label={t("isReminded")} className="size-4" /></span> : (
                <Button size="icon-sm" variant="ghost" pending={remind.isLoading && sending.length === 1 && sending[0] === row.reviewId} disabled={remind.isLoading} title={t("remindOne", { name: firstName(row.subjectDisplayName) })} aria-label={t("remindOne", { name: firstName(row.subjectDisplayName) })} onClick={() => void send([row.reviewId])}>
                  <Bell aria-hidden />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </ReviewSection>
  );
}

/** The team's reviews as one table (D-185): her self-review, the colleagues, your review, and the one action. */
function TeamTable({ rows, cycleId, title }: { rows: ReviewsWorkspaceTeamRowDto[]; cycleId: string | null; title: string }) {
  const t = useTranslations("reviews.TeamTable");
  return (
    <ReviewSection id="team" title={title} flush>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-start max-sm:block max-sm:min-w-0">
          <thead className="max-sm:hidden">
            <tr className="type-meta text-muted-foreground">
              <th scope="col" className="px-6 py-3 text-start font-semibold">{t("person")}</th>
              <th scope="col" className="px-3 py-3 text-start font-semibold">{t("selfAssessment")}</th>
              <th scope="col" className="px-3 py-3 text-start font-semibold">{t("peers")}</th>
              <th scope="col" className="px-3 py-3 text-start font-semibold">{t("yourReview")}</th>
              <th scope="col" className="px-6 py-3"><span className="sr-only">{t("action")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-t border-border max-sm:block">
            {rows.map((row) => <TeamRow key={row.reviewId} row={row} cycleId={cycleId} />)}
          </tbody>
        </table>
      </div>
    </ReviewSection>
  );
}

function TeamRow({ row, cycleId }: { row: ReviewsWorkspaceTeamRowDto; cycleId: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.TeamRow");
  const heads = useTranslations("reviews.TeamTable");
  // On a phone each person is a small card: the column heads become labels beside the values.
  const line = "max-sm:col-span-2 max-sm:flex max-sm:justify-between max-sm:gap-4 max-sm:px-5 max-sm:py-1 max-sm:before:font-normal max-sm:before:content-[attr(data-label)]";
  const href = withCycle(reviewHref(row.reviewId), cycleId);
  const day = (iso: string | null | undefined) => dayLabel(iso?.slice(0, 10), format.locale);
  const self = row.selfStep === "Off" ? <span className="text-muted-foreground">–</span>
    : row.selfStep === "Submitted" ? t("selfIn", { day: day(row.selfSubmittedAt) })
    : t("selfDue", { day: day(row.dueDate) });
  const peers = row.peerStep === "Off" || row.peerTotal === 0 ? <span className="text-muted-foreground">–</span>
    : row.peerDeclined ? t("peersDeclined", { answered: row.peerAnswered, total: row.peerTotal, declined: row.peerDeclined })
    : t("peers", { answered: row.peerAnswered, total: row.peerTotal });
  const mine = row.reviewStep === "ReadyToWrite" ? t("readyToWrite")
    : row.reviewStep === "Writing" ? (row.managerSavedAt ? t("writingSaved", { day: day(row.managerSavedAt) }) : t("writing"))
    : row.reviewStep === "Closed" ? t("closed")
    : row.finalLabel && row.calibrationChanged ? t("sentChanged", { label: row.managerLabel ?? "", final: row.finalLabel })
    : row.managerLabel ? t("sent", { label: row.managerLabel }) : t("sentPlain");
  let action: ReactNode;
  if (row.nextAction === "WriteReview") {
    action = (
      <Button size="sm" variant="outline" asChild>
        <Link href={href}>{row.reviewStep === "Writing" ? t("continue") : t("writeReview")}</Link>
      </Button>
    );
  } else {
    action = <Button size="sm" variant="ghost" asChild><Link href={href} aria-label={t("openSReview", { subjectDisplayName: row.subjectDisplayName })}>{t("open")}</Link></Button>;
  }
  return (
    <tr className="align-middle max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:py-3">
      <td className="px-6 py-3.5 max-sm:px-5 max-sm:py-1.5">
        <div className="flex items-center gap-3">
          <PersonInitials name={row.subjectDisplayName} id={row.subjectEmployeeId} size="md" />
          <Link href={href} className="type-label font-semibold text-foreground hover:underline">{row.subjectDisplayName}</Link>
        </div>
      </td>
      <td data-label={heads("selfAssessment")} className={cn("px-3 py-3.5 type-body text-foreground", line)}>{self}</td>
      <td data-label={heads("peers")} className={cn("px-3 py-3.5 type-body tabular-nums text-foreground", line)}>{peers}</td>
      <td data-label={heads("yourReview")} className={cn("px-3 py-3.5 type-label font-semibold text-foreground", line)}>{mine}</td>
      <td className="px-6 py-3.5 text-end max-sm:col-start-2 max-sm:row-start-1 max-sm:px-5 max-sm:py-1.5">{action}</td>
    </tr>
  );
}

// ── Flagged reviews a calibrator has to look at (D-35) ─────────────────────────────

function SessionLead({ session, cycleId }: { session: ReviewsWorkspaceSessionDto; cycleId: string | null }) {
  const t = useTranslations("reviews.SessionLead");
  return (
    <section aria-labelledby={`session-${session.roundId}`} className="flex flex-wrap items-center justify-between gap-4 rounded-surface bg-card p-surface">
      <div>
        <p className="type-meta text-muted-foreground">{session.roundName}</p>
        <h2 id={`session-${session.roundId}`} className="mt-1 type-section-title text-foreground">{t("toLookAt", { count: session.toLookAt })}</h2>
      </div>
      <Button asChild><Link href={withCycle(calibrationHref(session.roundId), cycleId)}>{t("lookAtThem")}<ArrowRight className="size-4" aria-hidden /></Link></Button>
    </section>
  );
}

// ── The row beneath: asked of you, your own review, past results ─────────────────

function BottomRow({ data, ownIsLead }: { data: ReviewsWorkspaceDto; ownIsLead: boolean }) {
  // Beside the reviews they write when they write any; here otherwise.
  const ownCompact = !ownIsLead && data.toWrite.length === 0 ? data.own : null;
  const parts = [
    ownCompact ? <OwnReview key="own" own={ownCompact} cycleId={data.cycleId} /> : null,
    data.askedOfYou.length ? <AskedOfYou key="asked" data={data} /> : null,
    ownIsLead || (!data.own && !data.toWrite.length)
      ? (data.pastResults.some((result) => result.reviewId !== data.own?.reviewId) ? <PastResults key="past" data={data} /> : null)
      : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  // Peers end together; a part alone takes the row, never half of it (D-124).
  return <div className={parts.length > 1 ? "grid items-stretch gap-6 lg:grid-cols-2" : "grid"}>{parts}</div>;
}

function AskedOfYou({ data }: { data: ReviewsWorkspaceDto }) {
  const format = useFormat();
  const t = useTranslations("reviews.AskedOfYou");
  return (
    // The count is what still waits on you; answered and declined requests stay listed without counting.
    <ReviewSection id="asked" title={t("askedOfYou")} count={data.askedOfYou.filter((r) => r.state === "Open").length || undefined} flush>
      <ul className="divide-y divide-border">
        {data.askedOfYou.map((request) => (
          <li key={request.requestId} className="flex items-center gap-4 px-5 py-4">
            <PersonInitials name={request.subjectDisplayName} id={request.subjectEmployeeId} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="type-label text-foreground">{request.subjectDisplayName}</p>
              <p className="type-meta text-muted-foreground">
                {request.state === "Open" ? `${request.questions} ${request.questions === 1 ? "question" : "questions"}`
                  : request.state === "Answered" ? t("sent", { dayLabel: dayLabel(request.respondedAt?.slice(0, 10), format.locale) })
                  : request.state === "Declined" ? t("declined") : t("closed")}
              </p>
            </div>
            {request.state === "Open" ? (
              <>
                <DueChip date={request.dueDate} late={request.daysLate > 0} />
                <Button size="sm" asChild><Link href={peerRequestHref(request.requestId)}>{t("giveInput")}</Link></Button>
              </>
            ) : request.state === "Answered" ? <StatusBadge tone="success" dot>{t("sent2")}</StatusBadge> : <StatusBadge tone="muted">{request.state}</StatusBadge>}
          </li>
        ))}
      </ul>
    </ReviewSection>
  );
}

function PastResults({ data }: { data: ReviewsWorkspaceDto }) {
  const t = useTranslations("reviews.PastResults");
  const download = useDownloadReviewPdf();
  return (
    <ReviewSection id="past" title={t("pastResults")} flush>
      <ul className="divide-y divide-border">
        {data.pastResults.filter((result) => result.reviewId !== data.own?.reviewId).map((result) => (
          <li key={result.reviewId} className="flex items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <Link href={reviewHref(result.reviewId)} className="type-subsection-title text-foreground hover:underline">{result.label ?? t("released")}</Link>
              <p className="type-meta text-muted-foreground">{result.cycleName} {result.roundName.toLowerCase()}{result.acknowledgedAt ? " " + t("acknowledged") : ""}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => void download(result.reviewId, `${result.roundName}.pdf`)}>
              <Download className="size-4" aria-hidden />{t("pdf")}
            </Button>
          </li>
        ))}
      </ul>
    </ReviewSection>
  );
}


export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
