"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { performancePaths, type ReviewRoundDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { PageContainer, PageHeader, PageSkeleton, StatusBadge, useBreadcrumbLabel } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { Check, Download, FileText } from "@repo/ds/icons";
import { RecordCycleScope, useWorkspaceContext } from "../../api/use-workspace";
import { useReviewRound } from "../../api/use-reviews";
import { ContentUnavailable } from "../content-unavailable";
import { calibrationHref, reviewHref, withCycle } from "@/lib/performance-routes";
import { CountTile, dayLabel } from "./review-parts";
import { MoveDueDates } from "./move-due-dates";
import { RoundSetup } from "./round-setup";
import { useRecentRecord } from "@repo/api/react";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import type { Format } from "@repo/ds/lib/use-format";
import type { Say } from "@/i18n/say";
import { PageRefusal } from "@repo/auth";

/** One round's page in each state (boards 04–07): setup while Draft, monitoring while running, the outcome once closed. */
export function RoundPage() {
  const t = useTranslations("reviews.RoundPage");
  const format = useFormat();
  const { roundId } = useParams<{ roundId: string }>();
  const context = useWorkspaceContext();
  const isAdmin = context.data?.capabilities.administers ?? false;
  const query = useReviewRound(roundId, isAdmin);
  useRecentRecord(
    "performance",
    query.data ? { label: query.data.name, kind: "Review round", href: `/performance/reviews/rounds/${query.data.id}` } : null,
  );
  useBreadcrumbLabel(roundId, query.data?.name);
  if (context.isLoading || (isAdmin && query.isLoading)) return <PageSkeleton rows={7} width="wide" label={t("loadingTheRound")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (!isAdmin) return <PageContainer><PageRefusal /></PageContainer>;
  if (query.error) return <ContentUnavailable list="reviews" error={query.error} onRetry={query.refetch} />;
  const round = query.data;
  if (!round) return <PageSkeleton rows={7} width="wide" label={t("loadingTheRound")} />;
  const canCalibrate = context.data?.capabilities.canCalibrate ?? false;

  return (
    <RecordCycleScope cycleId={round.cycleId}>
      <PageContainer width="wide">
        <PageHeader className="mb-4"
          back={{ href: withCycle("/reviews", round.cycleId), label: t("reviews") }}
          title={<span className="inline-flex flex-wrap items-center gap-3">{round.name}<RoundBadge round={round} /></span>}
          description={describe(round, (key, values) => t(`describe.${key}` as "describe.draft", values as never), format)}
          actions={round.state === "Draft" ? null : (
            <>
              {/* The round's results as a spreadsheet (B-434), released or not. */}
              <Button variant="outline" asChild>
                <a href={performancePaths.roundResults(round.id)} download><Download className="size-4" aria-hidden />{t("exportResults")}</a>
              </Button>
              {round.state === "Active" ? <RunningActions round={round} canCalibrate={canCalibrate} /> : null}
            </>
          )}
        />
        {round.state === "Draft" ? <RoundSetup round={round} /> : round.state === "Active" ? <RoundRunning round={round} /> : <RoundClosed round={round} />}
      </PageContainer>
    </RecordCycleScope>
  );
}

/** Sits inside the page title, so it resets to the system face rather than inherit the title's serif. */
function RoundBadge({ round }: { round: ReviewRoundDto }) {
  const t = useTranslations("reviews.RoundBadge");
  return round.state === "Active" ? <StatusBadge className="font-sans" tone="warning" dot>{t("running")}</StatusBadge>
    : round.state === "Draft" ? <StatusBadge className="font-sans" tone="neutral" dot>{t("draft")}</StatusBadge>
    : <StatusBadge className="font-sans" tone="muted" dot>{t("closed")}</StatusBadge>;
}

function describe(round: ReviewRoundDto, say: Say, format: Format): string {
  if (round.state === "Draft") return say("draft", { cycle: round.cycleName });
  const people = round.progress ? round.progress.stages.find((s) => s.stage === "ManagerAssessment")?.total ?? 0 : round.outcome?.total ?? 0;
  if (round.state === "Active")
    return say("active", { count: people, day: dayLabel(round.launchedAt?.slice(0, 10), format.locale), period: format.range(round.periodStart, round.periodEnd) });
  const period = format.range(round.periodStart, round.periodEnd);
  return round.outcome?.releasedAt ? say("released", { period, day: dayLabel(round.outcome.releasedAt.slice(0, 10), format.locale) }) : period;
}

// ── Running (board 06) ─────────────────────────────────────────────────────────────

function RunningActions({ round, canCalibrate }: { round: ReviewRoundDto; canCalibrate: boolean }) {
  const t = useTranslations("reviews.RunningActions");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <MoveDueDates round={round} />
      {round.calibrationEnabled && canCalibrate ? (
        <Button variant="outline" asChild><Link href={withCycle(calibrationHref(round.id), round.cycleId)}>{t("calibration")}</Link></Button>
      ) : null}
    </div>
  );
}

function RoundRunning({ round }: { round: ReviewRoundDto }) {
  const tr = useTranslations("reviews.RoundRunning");
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-labelledby="activity-heading">
        <h2 id="activity-heading" className="mb-3 type-meta text-muted-foreground">{tr("roundActivity")}</h2>
        <Activity round={round} />
      </section>
      <section aria-labelledby="config-heading">
        <h2 id="config-heading" className="mb-3 type-meta text-muted-foreground">{tr("configurationFrozenAtLaunch")}</h2>
        <FrozenConfiguration round={round} />
      </section>
    </div>
  );
}

function Activity({ round }: { round: ReviewRoundDto }) {
  const format = useFormat();
  const t = useTranslations("reviews.Activity");
  if (round.activity.length === 0) return <p className="type-body-secondary text-muted-foreground">{t("noActivityYet")}</p>;
  return (
    <ol className="space-y-4">
      {round.activity.slice(0, 6).map((entry, index) => (
        <li key={`${entry.kind}-${entry.at}-${index}`} className="flex gap-3">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success text-background"><Check className="size-3" aria-hidden /></span>
          <div className="min-w-0">
            <p className="type-label text-foreground">{entry.text}</p>
            <p className="type-meta text-muted-foreground">{[dayLabel(entry.at.slice(0, 10), format.locale), entry.actorName].filter(Boolean).join(" · ")}</p>
            {entry.detail ? <p className="mt-0.5 type-body-secondary text-muted-foreground">{entry.detail}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

function FrozenConfiguration({ round }: { round: ReviewRoundDto }) {
  const t = useTranslations("reviews.FrozenConfiguration");
  const config = round.configuration;
  if (!config) return null;
  const chips: string[] = [
    ...(config.selfAssessment ? [t("self")] : []),
    ...(config.peerInput ? [t("peers")] : []),
    ...(config.objectiveRatings ? [t("objectiveRatings")] : []),
    ...(config.competencies.length ? [t("competencies", { count: config.competencies.length })] : []),
    ...(config.questions || config.peerInput ? [t("questions", { length: round.questions.length })] : []),
    ...(config.potential ? [t("potential")] : []),
    ...(config.calibration ? [t("calibration")] : []),
  ];
  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("frozenConfiguration")}>
      {chips.map((chip) => <li key={chip} className="rounded-control bg-card px-2.5 py-1 type-meta-strong text-foreground">{chip}</li>)}
    </ul>
  );
}

// ── Closed (board 07) ──────────────────────────────────────────────────────────────

function RoundClosed({ round }: { round: ReviewRoundDto }) {
  const format = useFormat();
  const t = useTranslations("reviews.RoundClosed");
  const outcome = round.outcome!;
  const max = Math.max(1, ...outcome.distribution.map((b) => b.count));
  const top = outcome.distribution.reduce((best, b) => (b.count > best.count ? b : best), outcome.distribution[0] ?? { value: 0, label: "", count: 0 });
  return (
    <div className="space-y-10">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CountTile label={t("released")} value={outcome.released} foot={t("ofReviews", { total: outcome.total })} />
        <CountTile label={t("acknowledged")} value={outcome.acknowledged} total={outcome.released}
          foot={outcome.notAcknowledged.length ? t("notYet", { count: outcome.notAcknowledged.length }) : t("everyone")} />
        <CountTile label={t("calibrated")} value={outcome.calibratedChanged}
          foot={outcome.calibratedChanged ? t("ratingsChanged", { down: outcome.calibratedDown, up: outcome.calibratedUp }) : t("noRatingChanged")} />
        <CountTile label={t("closedWithoutAResult")} value={outcome.closedWithoutResult.length} foot={outcome.closedWithoutResult.length ? t("eachWithReason") : t("noneFoot")} />
      </div>

      <section aria-labelledby="ratings-heading" className="rounded-surface bg-card p-surface">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 id="ratings-heading" className="type-section-title text-foreground">{t("finalRatings")}</h2>
          <span className="type-meta text-muted-foreground">{t("released2", { released: outcome.released })}</span>
        </div>
        <div className="grid h-56 items-end gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, outcome.distribution.length)}, minmax(0, 1fr))` }}
          role="img" aria-label={outcome.distribution.map((b) => `${b.label} ${b.count}`).join(", ")}>
          {outcome.distribution.map((bucket) => (
            <div key={bucket.value} className="flex h-full flex-col items-center justify-end gap-2">
              <span className="type-label tabular-nums text-foreground">{bucket.count}</span>
              <span className={cn("w-full rounded-control", bucket.value === top.value ? "bg-primary" : "bg-primary/60")}
                style={{ height: `${Math.max(4, (bucket.count / max) * 100)}%` }} />
              <span className="text-center type-meta text-muted-foreground">{bucket.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-3">
        <section aria-labelledby="closed-heading">
          <h2 id="closed-heading" className="mb-3 type-meta text-muted-foreground">{t("closedWithoutAResult")}</h2>
          {outcome.closedWithoutResult.length ? (
            <ul className="divide-y divide-border rounded-surface bg-card">
              {outcome.closedWithoutResult.map((closed) => (
                <li key={closed.reviewId}>
                  <Link href={reviewHref(closed.reviewId)} className="flex items-center gap-3 px-4 py-3 hover:bg-inlay/60">
                    <PersonInitials name={closed.subjectDisplayName} id={closed.subjectEmployeeId} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block type-label text-foreground">{closed.subjectDisplayName}</span>
                      <span className="block type-meta text-muted-foreground">{closed.reason}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="type-body-secondary text-muted-foreground">{t("none")}</p>}
        </section>
        <section aria-labelledby="unack-heading">
          <h2 id="unack-heading" className="mb-3 type-meta text-muted-foreground">{t("notAcknowledgedYet", { length: outcome.notAcknowledged.length })}</h2>
          {outcome.notAcknowledged.length ? (
            <div className="flex flex-wrap items-center gap-3">
              <AvatarStack names={outcome.notAcknowledged.map((p) => p.displayName)} ids={outcome.notAcknowledged.map((p) => p.employeeId)} size="sm" max={4} />
              {outcome.nextAcknowledgementReminder ? <span className="type-meta text-muted-foreground">{t("nextReminder", { nextAcknowledgementReminder: dayLabel(outcome.nextAcknowledgementReminder, format.locale) })}</span> : null}
            </div>
          ) : <p className="type-body-secondary text-muted-foreground">{t("everyoneHasAcknowledged")}</p>}
        </section>
        <section aria-labelledby="records-heading">
          <h2 id="records-heading" className="mb-3 type-meta text-muted-foreground">{t("records")}</h2>
          <RecordsTile released={outcome.released} />
        </section>
      </div>
    </div>
  );
}

function RecordsTile({ released }: { released: number }): ReactNode {
  const t = useTranslations("reviews.RecordsTile");
  return (
    <div className="flex items-center gap-3 rounded-surface bg-card px-4 py-3.5">
      <span className="flex size-9 items-center justify-center rounded-control bg-inlay text-muted-foreground"><FileText className="size-4" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block type-label text-foreground">{t("review", { released })} {released === 1 ? t("pdf") : t("pdfs")}</span>
        <span className="block type-meta text-muted-foreground">{t("onePerPersonFromThe")}</span>
      </span>
    </div>
  );
}
