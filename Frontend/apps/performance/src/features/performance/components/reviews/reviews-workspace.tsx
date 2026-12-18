"use client";

import { WorkspaceSkeleton } from "@/shell/workspace-skeletons";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { ReviewsWorkspaceDto, ReviewsWorkspaceOwnDto, ReviewsWorkspaceRoundDto, ReviewsWorkspaceSessionDto, ReviewsWorkspaceTeamRowDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton, PageContainer, PageHeader, StatusBadge } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { ArrowRight, Bell, Download, Layers, Pencil } from "@repo/ds/icons";
import { useSelectedCycleId } from "../../api/use-workspace";
import { useDownloadReviewPdf, useReviewActions, useReviewsWorkspace } from "../../api/use-review-work";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { ContentUnavailable } from "../content-unavailable";
import { formatDate } from "../../lib";
import { calibrationHref, peerRequestHref, reviewHref, roundHref, withCycle } from "@/lib/performance-routes";
import { CountTile, DueChip, ProgressRing, ReviewSection, StageTrack, dayLabel, dueIn, type Step } from "./review-parts";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { useSay } from "@repo/ds/lib/say";
import { NextCard, em, type NextColumn } from "../year/year-next";
import { DraftRoundButton } from "./draft-round-button";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import type { Say } from "@/i18n/say";

/**
 * Reviews (boards 01–03, 18): one landing composed from what the viewer holds. The person's own review leads for someone
 * who only has their own; a reviewer's ready review leads their page; a round administrator's running round leads theirs.
 */
export function ReviewsWorkspace() {
  const t = useTranslations("reviews.ReviewsWorkspace");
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
  const running = data.rounds.find((round) => round.state === "Active") ?? null;
  const ready = data.toWrite.filter((row) => row.nextAction === "WriteReview");
  const lead: "round" | "ready" | "own" | "firstRound" | null = data.canAdminister
    ? running ? "round" : data.rounds.length === 0 ? "firstRound" : null
    : ready.length > 0 ? "ready" : data.own ? "own" : null;
  const ownIsLead = lead === "own" || (lead === null && data.toWrite.length === 0 && data.own !== null);
  const writes = data.toWrite.length > 0;

  return (
    <PageContainer width="wide">
      <PageHeader className="mb-4"
        title={t("reviews")}
        size="display"
        description={headline(data, running, headlineWords, format.locale)}
        actions={writes ? <RoundDue rows={data.toWrite} /> : null}
      />

      <div className="space-y-10">
        {data.sessions.map((session) => <SessionLead key={session.roundId} session={session} cycleId={data.cycleId} />)}
        <div data-tour={PERFORMANCE_SPOTS.reviewsLead} className="empty:hidden">
          {lead === "round" && running ? <RunningRoundCard round={running} cycleId={data.cycleId} cycleEnd={data.cycleEnd} /> : null}
          {lead === "firstRound" ? <FirstRoundCard data={data} /> : null}
          {ownIsLead && data.own ? (writingOwn(data.own) && data.year
            ? <SelfReviewStart own={data.own} year={data.year} cycleId={data.cycleId} />
            : <OwnReviewCard own={data.own} cycleName={data.cycleName} cycleId={data.cycleId} />) : null}
        </div>
        {!data.own && data.notIncluded ? <NotIncluded data={data} /> : null}
        {!data.own && !data.notIncluded && !writes && !data.canAdminister && data.askedOfYou.length === 0 ? (
          <p className="type-body-secondary text-muted-foreground">{t("noReviewYetIn")} {data.cycleName ?? t("thisCycle")}.</p>
        ) : null}
        {ownIsLead && data.own && writingOwn(data.own) && data.year?.writers.length ? <WroteToYou writers={data.year.writers} /> : null}
        {ownIsLead && data.own && !writingOwn(data.own) && data.own.state !== "Finalized" && data.year ? <YearFacts data={data} /> : null}

        {writes ? (
          <div data-tour={PERFORMANCE_SPOTS.reviewsTeam} className="grid gap-6">
            <WriteHeadline rows={data.toWrite} cycleId={data.cycleId} />
            <TeamTable rows={data.toWrite} cycleId={data.cycleId} title={data.canAdminister ? t("reviewsYouWrite") : t("yourTeam")} />
          </div>
        ) : null}
        {data.canAdminister && data.rounds.length > 0 ? (
          <div data-tour={PERFORMANCE_SPOTS.reviewsRounds}>
            <RoundList rounds={data.rounds} cycleId={data.cycleId} cycleName={data.cycleName} />
          </div>
        ) : null}

        <BottomRow data={data} ownIsLead={ownIsLead} />
      </div>
    </PageContainer>
  );
}

function headline(data: ReviewsWorkspaceDto, running: ReviewsWorkspaceRoundDto | null, say: Say, locale: string): string | undefined {
  if (data.canAdminister) {
    const count = data.rounds.filter((r) => r.state === "Active").length;
    return (count ? say("running", { count, cycle: data.cycleName ?? "" }) : data.cycleName ?? "").trim() || undefined;
  }
  if (data.own && data.own.state === "SelfAssessment" && data.own.selfAssessmentEnabled)
    return say("selfDue", { round: data.own.roundName, day: dayLabel(data.own.selfAssessmentDue, locale) });
  if (data.own) return data.own.roundName;
  return running?.name;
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
        <ul aria-label={t("yourGoals")} className="grid content-center gap-3">
          {year.goals.map((goal) => (
            <li key={goal.objectiveId} className="flex items-center gap-4">
              <ProgressRing value={goal.progress} size={44} tone={goal.status === "AtRisk" || goal.status === "OffTrack" ? "warning" : "success"} />
              <span className="type-narrative text-foreground">{goal.title}</span>
            </li>
          ))}
        </ul>
      ) : null}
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
    : t("isWritingYourReview", { reviewerName: firstName(own.reviewerName) });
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

/** Where the reviews stand, in one line, and the one review to write next (D-185). */
function WriteHeadline({ rows, cycleId }: { rows: ReviewsWorkspaceTeamRowDto[]; cycleId: string | null }) {
  const t = useTranslations("reviews.WriteHeadline");
  const ready = rows.filter((r) => r.nextAction === "WriteReview");
  const sent = rows.filter((r) => r.reviewStep === "Submitted" || r.reviewStep === "Released").length;
  const waiting = rows.filter((r) => r.reviewStep === "Waiting").length;
  const next = ready.find((r) => r.reviewStep === "ReadyToWrite") ?? ready[0] ?? null;
  const parts = [
    ready.length ? t.rich("ready", { count: ready.length, em }) : null,
    sent ? t("sent", { count: sent }) : null,
    waiting ? t("waiting", { count: waiting }) : null,
  ].filter(Boolean);
  return (
    <section aria-label={t("label")} className="flex flex-wrap items-center gap-4 rounded-surface bg-card px-[26px] py-[22px]">
      <h2 className="min-w-0 flex-1 type-page-title text-foreground">
        {parts.length ? parts.map((part, index) => <span key={index}>{index > 0 ? ", " : null}{part}</span>) : t("nothing")}
      </h2>
      {next ? (
        <Button asChild>
          <Link href={withCycle(reviewHref(next.reviewId), cycleId)}>
            <Pencil data-icon="inline-start" aria-hidden />
            {next.reviewStep === "Writing" ? t("continue", { name: firstName(next.subjectDisplayName) }) : t("write", { name: firstName(next.subjectDisplayName) })}
          </Link>
        </Button>
      ) : null}
    </section>
  );
}

/** The team's reviews as one table (D-185): her self-review, the colleagues, your review, and the one action. */
function TeamTable({ rows, cycleId, title }: { rows: ReviewsWorkspaceTeamRowDto[]; cycleId: string | null; title: string }) {
  const t = useTranslations("reviews.TeamTable");
  const firstReady = rows.findIndex((row) => row.reviewStep === "ReadyToWrite");
  return (
    <ReviewSection id="team" title={title} flush>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-start">
          <thead>
            <tr className="type-meta text-muted-foreground">
              <th scope="col" className="px-6 py-3 font-semibold">{t("person")}</th>
              <th scope="col" className="px-3 py-3 font-semibold">{t("selfAssessment")}</th>
              <th scope="col" className="px-3 py-3 font-semibold">{t("peers")}</th>
              <th scope="col" className="px-3 py-3 font-semibold">{t("yourReview")}</th>
              <th scope="col" className="px-6 py-3"><span className="sr-only">{t("action")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-t border-border">
            {rows.map((row, index) => <TeamRow key={row.reviewId} row={row} cycleId={cycleId} primary={index === firstReady} />)}
          </tbody>
        </table>
      </div>
    </ReviewSection>
  );
}

function TeamRow({ row, cycleId, primary }: { row: ReviewsWorkspaceTeamRowDto; cycleId: string | null; primary: boolean }) {
  const format = useFormat();
  const t = useTranslations("reviews.TeamRow");
  const actions = useReviewActions(row.reviewId);
  const [nudged, setNudged] = useState(false);
  const href = withCycle(reviewHref(row.reviewId), cycleId);
  const day = (iso: string | null | undefined) => dayLabel(iso?.slice(0, 10), format.locale);
  const waiting = row.reviewStep === "Waiting";
  const late = waiting && row.daysLate > 0;
  const self = row.selfStep === "Off" ? <span className="text-muted-foreground">–</span>
    : row.selfStep === "Submitted" ? t("selfIn", { day: day(row.selfSubmittedAt) })
    : <span className={cn(late && "text-warning")}>{late ? t("selfNotIn", { day: day(row.dueDate) }) : t("selfDue", { day: day(row.dueDate) })}</span>;
  const peers = row.peerStep === "Off" || row.peerTotal === 0 ? <span className="text-muted-foreground">–</span>
    : row.peerDeclined ? t("peersDeclined", { answered: row.peerAnswered, total: row.peerTotal, declined: row.peerDeclined })
    : t("peers", { answered: row.peerAnswered, total: row.peerTotal });
  const mine = waiting ? t("onceItsIn")
    : row.reviewStep === "ReadyToWrite" ? t("readyToWrite")
    : row.reviewStep === "Writing" ? (row.managerSavedAt ? t("writingSaved", { day: day(row.managerSavedAt) }) : t("writing"))
    : row.reviewStep === "Closed" ? t("closed")
    : row.finalLabel && row.calibrationChanged ? t("sentChanged", { label: row.managerLabel ?? "", final: row.finalLabel })
    : row.managerLabel ? t("sent", { label: row.managerLabel }) : t("sentPlain");
  let action: ReactNode;
  if (row.nextAction === "WriteReview") {
    action = (
      <Button size="sm" variant={primary ? "default" : "outline"} asChild>
        <Link href={href}>{row.reviewStep === "Writing" ? t("continue") : t("writeReview")}</Link>
      </Button>
    );
  } else if (waiting) {
    action = nudged ? <span className="type-meta text-muted-foreground">{t("nudged")}</span> : (
      <AsyncButton size="sm" variant="outline" pending={actions.nudge.isLoading}
        onClick={() => void actions.nudge.mutateAsync("self").then(() => setNudged(true)).catch((error) => reportPerformanceFailure(error, t("couldntNudge")))}>
        <Bell data-icon="inline-start" aria-hidden />{t("nudge")}
      </AsyncButton>
    );
  } else {
    action = <Button size="sm" variant="ghost" asChild><Link href={href} aria-label={t("openSReview", { subjectDisplayName: row.subjectDisplayName })}>{t("open")}</Link></Button>;
  }
  return (
    <tr className="align-middle">
      <td className="px-6 py-3.5">
        <div className="flex items-center gap-3">
          <PersonInitials name={row.subjectDisplayName} id={row.subjectEmployeeId} size="md" />
          <Link href={href} className="type-label font-semibold text-foreground hover:underline">{row.subjectDisplayName}</Link>
        </div>
      </td>
      <td className="px-3 py-3.5 type-body text-foreground">{self}</td>
      <td className="px-3 py-3.5 type-body tabular-nums text-foreground">{peers}</td>
      <td className="px-3 py-3.5 type-label font-semibold text-foreground">{mine}</td>
      <td className="px-6 py-3.5 text-end">{action}</td>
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

// ── Round administration (board 03) ───────────────────────────────────────────────

function RunningRoundCard({ round, cycleId, cycleEnd }: { round: ReviewsWorkspaceRoundDto; cycleId: string | null; cycleEnd: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.RunningRoundCard");
  const stage = (name: string) => round.stages.find((s) => s.stage === name);
  const self = stage("SelfAssessment");
  const peers = stage("PeerInput");
  const manager = stage("ManagerAssessment");
  const released = stage("Released");
  const today = new Date().toISOString().slice(0, 10);
  const passed = (date: string | null) => Boolean(date && date < today);
  const timeline: Step[] = [
    { label: t("launched"), detail: dayLabel(round.launchedAt?.slice(0, 10), format.locale), state: "done" },
    ...(round.selfAssessmentDue ? [{ label: round.peerInputDue ? t("selfAndPeersClose") : t("selfAssessmentsClose"), detail: dayLabel(round.selfAssessmentDue, format.locale),
      state: passed(round.selfAssessmentDue) ? "done" : "current" } as Step] : []),
    { label: t("managerReviewsClose"), detail: dayLabel(round.managerAssessmentDue, format.locale), state: passed(round.managerAssessmentDue) ? "done" : passed(round.selfAssessmentDue) || !round.selfAssessmentDue ? "current" : "todo" },
    ...(round.calibrationEnabled ? [{ label: t("calibration"), detail: t("whenManagerReviewsAreIn"), state: "todo" } as Step] : []),
    ...(cycleEnd ? [{ label: t("cycleEnds"), detail: dayLabel(cycleEnd, format.locale), state: "todo" } as Step] : []),
  ];
  return (
    <section aria-label={t("runningRound")} className="rounded-surface bg-card p-surface">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-11 items-center justify-center rounded-control bg-primary-tint text-primary-ink"><Layers className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <p className="type-meta text-muted-foreground">{t("runningLaunched", { dayLabel: dayLabel(round.launchedAt?.slice(0, 10), format.locale) })}</p>
            <h2 className="mt-1 type-page-title text-foreground">{round.name}</h2>
            <p className="mt-0.5 type-meta text-muted-foreground">
              {round.people} {round.people === 1 ? t("person") : t("people")} · {format.range(round.periodStart, round.periodEnd)}{round.calibrationEnabled ? " " + t("calibrationOn") : ""}
            </p>
          </div>
        </div>
        <Button asChild><Link href={withCycle(roundHref(round.roundId), cycleId)}>{t("openRound")}<ArrowRight className="size-4" aria-hidden /></Link></Button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {self ? <CountTile label={t("selfAssessments")} value={self.done} total={self.total} foot={t("stillOpen", { open: self.open })} /> : null}
        {peers ? <CountTile label={t("peerInput")} value={peers.done} total={peers.total} foot={t("declined", { count: peers.declined })} /> : null}
        {manager ? <CountTile label={t("managerReviews")} value={manager.done} total={manager.total} tone="primary" foot={t("readyToWrite", { readyToWrite: manager.readyToWrite })} /> : null}
        {released ? <CountTile label={t("released")} value={released.done} total={released.total} foot={round.calibrationEnabled ? t("afterCalibration") : t("afterManagerReviews")} /> : null}
      </div>
      <StageTrack className="mt-6" label={t("roundTimeline")} steps={timeline} />
    </section>
  );
}

/**
 * Before the year's first round (B-484): the Year's next step (D-105). The serif headline, one action, and the year's
 * figures as columns: who's in it, whose plans are approved, its last day.
 */
function FirstRoundCard({ data }: { data: ReviewsWorkspaceDto }) {
  const format = useFormat();
  const t = useTranslations("reviews.FirstRoundCard");
  const year = data.cycleName ?? "";
  // The last day as a figure: day and month, the year is in the headline.
  const ends = data.cycleEnd
    ? new Intl.DateTimeFormat(format.locale, { day: "numeric", month: "short" }).format(new Date(`${data.cycleEnd.slice(0, 10)}T12:00:00`))
    : null;
  const columns: NextColumn[] = [
    ...(data.cycleFacts
      ? [
          { key: "in", number: data.cycleFacts.participants, label: t("inYear") },
          { key: "approved", number: data.cycleFacts.approvedPlans, label: t("approved") },
        ]
      : []),
    ...(ends ? [{ key: "ends", number: ends, label: t("yearEnds") }] : []),
  ];
  return (
    <NextCard
      caret={null}
      eyebrow={t("eyebrow")}
      headline={t.rich("headline", { year, em })}
      action={
        data.cycleId ? <DraftRoundButton cycleId={data.cycleId} size="lg" /> : null
      }
      columns={columns}
    />
  );
}

function RoundList({ rounds, cycleId, cycleName }: { rounds: ReviewsWorkspaceRoundDto[]; cycleId: string | null; cycleName: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.RoundList");
  return (
    <ReviewSection id="rounds" title={t("rounds", { value: cycleName ?? "Cycle" })} count={rounds.length} flush>
      <ul className="divide-y divide-border">
        {rounds.map((round) => {
          const self = round.stages.find((s) => s.stage === "SelfAssessment");
          const share = round.state === "Closed" ? (round.people ? round.released / round.people : 0) : self && self.total ? self.done / self.total : 0;
          return (
            <li key={round.roundId}>
              <Link href={withCycle(roundHref(round.roundId), cycleId)} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-inlay/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={cn("flex size-10 items-center justify-center rounded-control", round.state === "Active" ? "bg-primary-tint text-primary" : "bg-inlay text-muted-foreground")}><Layers className="size-4" aria-hidden /></span>
                <span className="min-w-48 flex-1">
                  <span className="block type-label text-foreground">{round.name}</span>
                  <span className="block type-meta text-muted-foreground">{round.people} {round.people === 1 ? t("person") : t("people")} {t("components", { components: round.components })}</span>
                </span>
                {round.state !== "Draft" ? (
                  <span className="w-64">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-inlay"><span className="block h-full rounded-full bg-success" style={{ width: `${Math.round(share * 100)}%` }} /></span>
                    <span className="mt-1 block type-meta text-muted-foreground">
                      {round.state === "Closed" ? t("releasedAcknowledged", { released: round.released, acknowledged: round.acknowledged }) : self ? t("selfAssessments", { round: Math.round(share * 100) }) : t("managerReviews")}
                    </span>
                  </span>
                ) : null}
                <StatusBadge tone={round.state === "Active" ? "warning" : round.state === "Draft" ? "neutral" : "muted"}>
                  {round.state === "Active" ? t("running") : round.state === "Draft" ? t("draft") : t("closed", { formatDate: format.date(round.closedAt?.slice(0, 10)) })}
                </StatusBadge>
              </Link>
            </li>
          );
        })}
      </ul>
    </ReviewSection>
  );
}

// ── The row beneath: asked of you, your own review, past results ─────────────────

function BottomRow({ data, ownIsLead }: { data: ReviewsWorkspaceDto; ownIsLead: boolean }) {
  const ownCompact = !ownIsLead && data.own ? data.own : null;
  const parts = [
    ownCompact ? <OwnCompact key="own" own={ownCompact} cycleId={data.cycleId} /> : null,
    data.askedOfYou.length ? <AskedOfYou key="asked" data={data} /> : null,
    ownIsLead || (!data.own && !data.toWrite.length)
      ? (data.pastResults.some((result) => result.reviewId !== data.own?.reviewId) ? <PastResults key="past" data={data} /> : null)
      : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  // Peers end together; a part alone takes the row, never half of it (D-124).
  return <div className={parts.length > 1 ? "grid items-stretch gap-6 lg:grid-cols-2" : "grid"}>{parts}</div>;
}

function OwnCompact({ own, cycleId }: { own: ReviewsWorkspaceOwnDto; cycleId: string | null }) {
  const format = useFormat();
  const t = useTranslations("reviews.OwnCompact");
  const writing = own.state === "SelfAssessment" && own.selfAssessmentEnabled;
  return (
    <ReviewSection id="own" title={t("yourOwnReview")} flush>
      <div className="flex items-center gap-4 px-5 py-4">
        <PersonInitials name={own.reviewerName} id={own.reviewerEmployeeId} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="type-label text-foreground">{t("reviewsYou", { reviewerName: own.reviewerName })}</p>
          <p className="type-meta text-muted-foreground">{writing ? t("selfAssessmentDue", { selfAssessmentDue: dayLabel(own.selfAssessmentDue, format.locale) }) : own.state === "Finalized" ? t("released") : t("withYourReviewer")}</p>
        </div>
        <Button size="sm" variant="outline" asChild><Link href={withCycle(reviewHref(own.reviewId), cycleId)}>{writing ? t("start") : t("open")}</Link></Button>
      </div>
    </ReviewSection>
  );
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
