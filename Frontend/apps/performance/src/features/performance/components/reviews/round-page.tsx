"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { ReviewRoundDto } from "@repo/api";
import { PageContainer, PageHeader, StatusBadge, useBreadcrumbLabel } from "@repo/ds/shell";
import { RoundPageSkeleton } from "@/shell/workspace-skeletons";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { FileText } from "@repo/ds/icons";
import { RecordCycleScope, useWorkspaceContext } from "../../api/use-workspace";
import { useReviewRound } from "../../api/use-reviews";
import { ContentUnavailable } from "../content-unavailable";
import { reviewHref, withCycle } from "@/lib/performance-routes";
import { CountTile, dayLabel } from "./review-parts";
import { ExportResults } from "./export-results";
import { RoundSetup } from "./round-setup";
import { useRecentRecord } from "@repo/api/react";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import type { Format } from "@repo/ds/lib/use-format";
import type { Say } from "@/i18n/say";
import { PageRefusal } from "@repo/auth";

/** One round's page in each state (boards 04–07): setup while Draft, the outcome once closed. While it runs, the Year page. */
export function RoundPage() {
  const t = useTranslations("reviews.RoundPage");
  const format = useFormat();
  const { roundId } = useParams<{ roundId: string }>();
  const context = useWorkspaceContext();
  const isAdmin = context.data?.capabilities.administers ?? false;
  const query = useReviewRound(roundId, isAdmin);
  useRecentRecord(
    "performance",
    query.data && query.data.state !== "Active" ? { label: query.data.name, kind: "Review round", href: `/performance/reviews/rounds/${query.data.id}` } : null,
  );
  useBreadcrumbLabel(roundId, query.data?.name);
  // While reviews run, the Year page is where they stand (B-838): old links, search and notifications land there.
  const router = useRouter();
  const running = query.data?.state === "Active";
  const cycleId = query.data?.cycleId ?? null;
  useEffect(() => { if (running) router.replace(withCycle("/", cycleId)); }, [running, cycleId, router]);
  if (context.isLoading || (isAdmin && query.isLoading)) return <RoundPageSkeleton label={t("loadingTheRound")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (!isAdmin) return <PageContainer><PageRefusal /></PageContainer>;
  if (query.error) return <ContentUnavailable list="reviews" error={query.error} onRetry={query.refetch} />;
  const round = query.data;
  if (!round || running) return <RoundPageSkeleton label={t("loadingTheRound")} />;

  return (
    <RecordCycleScope cycleId={round.cycleId}>
      <PageContainer width="wide">
        <PageHeader className="mb-4"
          back={{ href: withCycle("/", round.cycleId), label: round.cycleName }}
          title={<span className="inline-flex flex-wrap items-center gap-3">{round.name}<RoundBadge round={round} /></span>}
          description={describe(round, (key, values) => t(`describe.${key}` as "describe.draft", values as never), format)}
          actions={round.state === "Draft" ? null : (
            // The final results as a spreadsheet (B-434); while reviews run, the Year page has the same button.
            <ExportResults roundId={round.id} name={round.name} />
          )}
        />
        {round.state === "Draft" ? <RoundSetup round={round} /> : <RoundClosed round={round} />}
      </PageContainer>
    </RecordCycleScope>
  );
}

/** Sits inside the page title, so it resets to the system face rather than inherit the title's serif. */
function RoundBadge({ round }: { round: ReviewRoundDto }) {
  const t = useTranslations("reviews.RoundBadge");
  return round.state === "Draft" ? <StatusBadge className="font-sans" tone="neutral" dot>{t("draft")}</StatusBadge>
    : <StatusBadge className="font-sans" tone="muted" dot>{t("closed")}</StatusBadge>;
}

function describe(round: ReviewRoundDto, say: Say, format: Format): string {
  if (round.state === "Draft") return say("draft", { cycle: round.cycleName });
  const period = format.range(round.periodStart, round.periodEnd);
  return round.outcome?.releasedAt ? say("released", { period, day: dayLabel(round.outcome.releasedAt.slice(0, 10), format.locale) }) : period;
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
