"use client";

import { useMemo } from "react";
import { createPlatformApiClient, fusionSettingsQueryKeys, performancePaths, type CycleSettingsDto } from "@repo/api";
import { useApiMutation, useApiQuery, useApiQueryClient } from "@repo/api/query";
import { useAuth } from "@repo/auth";

/** Performance's AI switches, for the company AI page. Performance checks every read and write itself. */
export type PerformanceAiSwitches = Pick<CycleSettingsDto,
  "aiGoalSuggestionsEnabled" | "aiGoalCoachEnabled" | "aiReviewDraftsEnabled" | "aiCompetencyDraftsEnabled">;

const key = (tenantId: string | null) => ["performance-ai-settings", tenantId ?? "none"] as const;

/** Performance's settings, read only to show its AI switches; disabled when the person can't open Performance settings. */
export function usePerformanceAiSettings(enabled: boolean) {
  const { isAuthenticated, user } = useAuth();
  const client = useMemo(() => createPlatformApiClient(), []);
  return useApiQuery(key(user?.tenantId ?? null),
    (signal) => client.get<CycleSettingsDto>(performancePaths.settings(), { signal }),
    { enabled: isAuthenticated && enabled });
}

/** Saves the AI switches back with the rest of Performance's settings as read, so nothing else changes. */
export function useSavePerformanceAi() {
  const client = useMemo(() => createPlatformApiClient(), []);
  const queryClient = useApiQueryClient();
  const { user } = useAuth();
  return useApiMutation<CycleSettingsDto, { current: CycleSettingsDto; switches: PerformanceAiSwitches }>(
    ({ current, switches }) => client.put<CycleSettingsDto>(performancePaths.settings(), { ...current, ...switches, expectedVersion: current.version }),
    { onSuccess: async (data) => {
      queryClient.setQueryData(key(user?.tenantId ?? null), data);
      await queryClient.invalidateQueries({ queryKey: fusionSettingsQueryKeys.all() });
    } });
}
