"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AsyncButton } from "@repo/ds/shell";
import { roundHref, withCycle } from "@/lib/performance-routes";
import { useReviewRoundMutations } from "../../api/use-reviews";
import { reportPerformanceFailure } from "../../api/performance-failure";

/** Fusion drafts the year's round from its plan (D-164) and opens it for HR to look over. */
export function DraftRoundButton({ cycleId, variant = "default", size, className }: {
  cycleId: string;
  variant?: "default" | "outline";
  size?: "sm" | "lg";
  className?: string;
}) {
  const t = useTranslations("reviews.DraftRoundButton");
  const router = useRouter();
  const { draft } = useReviewRoundMutations(cycleId);
  return (
    <AsyncButton variant={variant} size={size} className={className} pending={draft.isLoading} pendingLabel={t("drafting")}
      onClick={async () => {
        try {
          const round = await draft.mutateAsync();
          router.push(withCycle(roundHref(round.id), cycleId));
        } catch (error) {
          reportPerformanceFailure(error, t("couldNotDraft"));
        }
      }}>
      {t("draftTheRound")}
    </AsyncButton>
  );
}
