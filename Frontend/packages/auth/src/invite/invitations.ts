"use client";

import { useCallback, useMemo, useRef } from "react";
import {
  corePeopleQueryKeys,
  coreWorkforceQueryKeys,
  createCorePeopleApi,
  createPlatformApiClient,
  type InvitationPlanDto,
  type SendInvitationsRequest,
} from "@repo/api";
import { useApiMutation, useApiQuery, useApiQueryClient } from "@repo/api/query";
import { useAuth } from "../auth-context";
import { canViewWorkforceAccess } from "../roles";

const usePeopleApi = () => useMemo(() => createCorePeopleApi(createPlatformApiClient()), []);

/** What an invite offers: how many each choice reaches, and what is planned. */
export function useInvitationPlan(enabled = true) {
  const api = usePeopleApi();
  const { user, isAuthenticated, isLoading } = useAuth();
  return useApiQuery(
    corePeopleQueryKeys.invitations(),
    useCallback((signal) => api.invitationPlan(signal), [api]),
    { enabled: enabled && !isLoading && isAuthenticated && canViewWorkforceAccess(user) }
  );
}

export function useInvitationMutations() {
  const api = usePeopleApi();
  const queryClient = useApiQueryClient();
  // The invite leaves once the plan, the list, the cards and the setup already show what was done (B-394), not a moment before.
  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: corePeopleQueryKeys.invitations() }),
      queryClient.invalidateQueries({ queryKey: corePeopleQueryKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: corePeopleQueryKeys.directory() }),
      queryClient.invalidateQueries({ queryKey: coreWorkforceQueryKeys.accessSubjectsSummary() }),
    ]);
    void queryClient.invalidateQueries({ queryKey: corePeopleQueryKeys.profiles() });
  }, [queryClient]);
  // A planned send leaves the list at once and comes back if the server refuses.
  const planBefore = useRef<InvitationPlanDto | undefined>(undefined);
  const dropPlanned = useCallback((scheduleId: string) => {
    const key = corePeopleQueryKeys.invitations();
    const plan = queryClient.getQueryData<InvitationPlanDto>(key);
    planBefore.current = plan;
    if (plan) queryClient.setQueryData<InvitationPlanDto>(key, { ...plan, scheduled: plan.scheduled.filter((item) => item.id !== scheduleId) });
  }, [queryClient]);
  const restorePlanned = useCallback(() => {
    if (planBefore.current) queryClient.setQueryData(corePeopleQueryKeys.invitations(), planBefore.current);
  }, [queryClient]);
  return {
    send: useApiMutation((request: SendInvitationsRequest) => api.sendInvitations(request), { onSuccess: refresh }),
    cancel: useApiMutation((scheduleId: string) => api.cancelInvitations(scheduleId), {
      onMutate: dropPlanned,
      onError: restorePlanned,
      onSuccess: refresh,
    }),
  };
}
