"use client";

import { fusionAttentionQueryKeys, performanceQueryKeys, reviewQueryKeys, type CalibrationDecisionRequest } from "@repo/api";
import { useApiMutation, useApiQuery, type ApiMutationInvalidation } from "@repo/api/query";
import { useApis } from "./use-performance";

/** A round's calibration by exception (D-35): who is still being written, ready, to look at; the flagged reviews. */
export function useCalibration(roundId: string) {
  const { performance } = useApis();
  return useApiQuery(performanceQueryKeys.calibration(roundId), (signal) => performance.getCalibration(roundId, signal), { retry: false });
}

/**
 * Keep, change with a reason, or undo. Each refreshes the round's calibration, the year (its flagged and ready counts),
 * the Reviews page and Home's work.
 */
export function useCalibrationDecisions(roundId: string) {
  const { performance } = useApis();
  const invalidateQueries: ApiMutationInvalidation[] = [
    { queryKey: performanceQueryKeys.calibration(roundId) },
    { queryKey: performanceQueryKeys.years() },
    { queryKey: reviewQueryKeys.all() },
    { queryKey: fusionAttentionQueryKeys.all() },
  ];
  const decide = useApiMutation(
    ({ reviewId, ...request }: CalibrationDecisionRequest & { reviewId: string }) => performance.decideCalibration(roundId, reviewId, request),
    { invalidateQueries }
  );
  /** Several in one go, refreshed once at the end; stops at the first that fails and says how many were saved. */
  const decideAll = useApiMutation(
    async (decisions: (CalibrationDecisionRequest & { reviewId: string })[]) => {
      let saved = 0;
      try {
        for (const { reviewId, ...request } of decisions) {
          await performance.decideCalibration(roundId, reviewId, request);
          saved++;
        }
        return { saved, error: null };
      } catch (error) {
        return { saved, error };
      }
    },
    { invalidateQueries }
  );
  const undo = useApiMutation(
    ({ reviewId, expectedVersion }: { reviewId: string; expectedVersion: number }) => performance.undoCalibrationDecision(roundId, reviewId, expectedVersion),
    { invalidateQueries }
  );
  return { decide, decideAll, undo };
}
