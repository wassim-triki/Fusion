"use client";

import {
  useApiMutation,
  useApiQuery,
  useApiQueryClient,
} from "@repo/api/query";
import type { RecoveryAction } from "./api";
import {
  archiveTenant,
  deactivateTenant,
  getTenant,
  getTenantContinuityHealth,
  initiateAdministratorRecovery,
  listProvisionableModules,
  provisionTenant,
  reactivateTenant,
  reissueInvitation,
  renameTenant,
  replaceInvitation,
  resendInvitation,
  revokeInvitation,
  setTenantProduct,
  type InitiateRecoveryInput,
  type ProvisionTenantInput,
  type TenantModule,
} from "./api";

export const tenantKeys = {
  all: ["platform", "tenants"] as const,
  detail: (tenantId: string) =>
    ["platform", "tenants", "detail", tenantId] as const,
  moduleCatalogue: ["platform", "tenants", "module-catalogue"] as const,
  continuity: (tenantId: string) =>
    ["platform", "tenants", "continuity", tenantId] as const,
};

/**
 * Recovery eligibility is decided on the server under the tenant lock, so this
 * is never served from cache: an operator must not be offered a recovery action
 * against a tenant that has since restored itself.
 */
export function useTenantContinuityHealth(tenantId: string) {
  return useApiQuery(
    tenantKeys.continuity(tenantId),
    (signal) => getTenantContinuityHealth(tenantId, signal),
    { staleTime: 0 }
  );
}

export function useInitiateAdministratorRecovery() {
  return useApiMutation(
    (input: InitiateRecoveryInput) => initiateAdministratorRecovery(input),
    { invalidateQueries: [{ queryKey: tenantKeys.all }] }
  );
}

export function useProvisionableModules() {
  return useApiQuery(
    tenantKeys.moduleCatalogue,
    (signal) => listProvisionableModules(signal),
    { staleTime: Infinity }
  );
}

export function useTenantDetail(tenantId: string) {
  return useApiQuery(
    tenantKeys.detail(tenantId),
    (signal) => getTenant(tenantId, signal),
    // The detail is the authoritative record a recovery action is judged
    // against, so it is never served from cache without revalidating.
    { staleTime: 0 }
  );
}

export function useProvisionTenant(
  onProvisioned: (tenantId: string) => void,
  onFailed?: (error: Error) => void
) {
  return useApiMutation(
    (input: ProvisionTenantInput) => provisionTenant(input),
    {
      onSuccess: (result) => onProvisioned(result.tenantId),
      onError: (error) => onFailed?.(error),
      invalidateQueries: [{ queryKey: tenantKeys.all }],
    }
  );
}

const LIFECYCLE = {
  deactivate: deactivateTenant,
  reactivate: reactivateTenant,
  archive: archiveTenant,
};

/**
 * The tenant lifecycle transition. Both outcomes — success and a stale-state
 * conflict — settle by refetching the record, so the page ends on the
 * authoritative Active/Deactivated/Archived state rather than on what was
 * attempted.
 */
export function useTenantLifecycle(action: keyof typeof LIFECYCLE) {
  return useApiMutation((tenantId: string) => LIFECYCLE[action](tenantId), {
    invalidateQueries: () => [{ queryKey: tenantKeys.all }],
  });
}

/** Renames the organization display name, then refetches the affected record. */
export function useRenameTenant() {
  return useApiMutation(
    (args: { tenantId: string; name: string }) =>
      renameTenant(args.tenantId, args.name),
    { invalidateQueries: () => [{ queryKey: tenantKeys.all }] }
  );
}

/** Turns a product on or off, then refetches the record so the tab shows the new state and who changed it. */
export function useSetTenantProduct() {
  return useApiMutation(
    (args: { tenantId: string; module: TenantModule; enabled: boolean }) =>
      setTenantProduct(args.tenantId, args.module, args.enabled),
    { invalidateQueries: () => [{ queryKey: tenantKeys.all }] }
  );
}

interface RecoveryArgs {
  tenantId: string;
  invitationId: string;
  email?: string;
}

/**
 * Every recovery outcome — including a stale-state conflict — settles by
 * refetching the tenant detail, so the page always ends on the authoritative
 * state rather than on what the operator expected to happen.
 */
export function useInvitationRecovery(action: RecoveryAction) {
  const queryClient = useApiQueryClient();

  return useApiMutation(
    (args: RecoveryArgs) => {
      switch (action) {
        case "resend":
          return resendInvitation(args.tenantId, args.invitationId);
        case "revoke":
          return revokeInvitation(args.tenantId, args.invitationId);
        case "replace":
          return replaceInvitation(
            args.tenantId,
            args.invitationId,
            args.email ?? ""
          );
        case "reissue":
          return reissueInvitation(args.tenantId, args.invitationId);
      }
    },
    {
      // `tenantKeys.all` is a prefix of `detail`, so it covers the record too.
      invalidateQueries: () => [{ queryKey: tenantKeys.all }],
      // A refused command is exactly when the operator's picture of the
      // invitation is most likely to be out of date, so the failure path
      // refreshes the record too.
      onError: (_error, args) => {
        void queryClient.invalidateQueries({
          queryKey: tenantKeys.detail(args.tenantId),
        });
      },
    }
  );
}
