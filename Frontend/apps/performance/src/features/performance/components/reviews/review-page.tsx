"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { PerformanceReviewDto } from "@repo/api";
import { useRecentRecord } from "@repo/api/react";
import { PageContainer, EmptyPage, PagePermissionNotice, useBreadcrumbLabel } from "@repo/ds/shell";
import { ReviewPageSkeleton } from "@/shell/workspace-skeletons";
import { useReview } from "../../api/use-reviews";
import { RecordCycleScope, useWorkspaceContext } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { AdministratorView } from "./review-admin";
import { ReviewLetter } from "./review-letter";
import { ManagerReview } from "./manager-review";
import { SelfReview } from "./self-review";

/**
 * One review as a page (H3): the person's self-review and the manager's review are the same page from either side
 * (B-764), each answer drafted only when asked, from what the writer ticks of the year; the released result reads like
 * a letter (D-73). HR keeps its operational view.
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
  if (context.isLoading || (context.data && review.isLoading)) return <ReviewPageSkeleton label={t("loading")} />;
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
  if (record.lens === "Administrator") return <AdministratorView record={record} written={<ManagerReview record={record} readOnly />} />;
  if (record.state === "Closed") return <EmptyPage headingLevel={1} title={t("closed")} description={record.closeReason ?? undefined} />;
  if (record.lens === "Subject") {
    if (record.state === "Finalized") return <ReviewLetter record={record} />;
    return <SelfReview record={record} />;
  }
  return <ManagerReview record={record} readOnly={!record.canEditManagerAssessment} />;
}


