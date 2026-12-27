"use client";

import { useMemo } from "react";
import { coreAccessPaths, coreAccessQueryKeys, type RolesOverviewDto } from "../core-access";
import { corePeopleQueryKeys, createCorePeopleApi } from "../core-people";
import { coreWorkforcePaths, coreWorkforceQueryKeys, type WorkforceAccessRosterSummaryDto } from "../core-workforce";
import { createPlatformApiClient } from "../platform";
import { useApiQuery } from "./useApiQuery";
import { useTenantSummary } from "./useFusionNavigation";

export type SetupStepKey = "company" | "organization" | "roles" | "invite";

export interface SetupStep {
  key: SetupStepKey;
  done: boolean;
}

export interface SetupGuide {
  /** Still reading; the steps aren't known yet. */
  pending: boolean;
  steps: SetupStep[];
  doneCount: number;
  /** The first step not done, which the guide opens; null once everything is done. */
  open: SetupStepKey | null;
  /** Everyone in the company today, the viewer included. */
  people: number;
  /** People invited or signed in, the viewer aside. */
  invited?: number;
  /** Invitations planned for later, when none is out yet. */
  planned?: number;
  /** The company's roles. */
  roles?: number;
}

/** Only the count is read. */
const FIRST_PEOPLE = { page: 1, pageSize: 1, sort: "EmploymentDate", direction: "Desc" } as const;

/**
 * The company's setup guide (D-09, B-188), the product tour's administrator track: four steps, each done from what the
 * company has, never from a stored checklist. Your brand: done once someone at the company saves it (Fusion's
 * opening logo and colour don't count). Organization and people: someone besides the viewer. Roles and settings: a role
 * made, changed or removed by someone at the company. Invite, last, so people arrive in a company that is ready: an
 * invitation out, planned or accepted, besides the viewer's own account. The performance year isn't setup: it comes back every year,
 * and Home offers the first one while there is none (B-756).
 */
export function useSetupGuide({
  enabled,
  selfEmployeeId,
}: {
  enabled: boolean;
  /** The viewer's own person, when they have one: they don't count as the company's people or invitations. */
  selfEmployeeId: string | null | undefined;
}): SetupGuide {
  const { client, people } = useMemo(() => {
    const api = createPlatformApiClient();
    return { client: api, people: createCorePeopleApi(api) };
  }, []);
  const tenant = useTenantSummary();
  const roster = useApiQuery(corePeopleQueryKeys.list(FIRST_PEOPLE), (signal) => people.people(FIRST_PEOPLE, signal), { enabled });
  const access = useApiQuery(
    coreWorkforceQueryKeys.accessSubjectsSummary(),
    (signal) => client.get<WorkforceAccessRosterSummaryDto>(coreWorkforcePaths.accessSubjectsSummary(), { signal }),
    { enabled },
  );
  const invitations = useApiQuery(corePeopleQueryKeys.invitations(), (signal) => people.invitationPlan(signal), { enabled });
  const roles = useApiQuery(coreAccessQueryKeys.roles(), (signal) => client.get<RolesOverviewDto>(coreAccessPaths.roles(), { signal }), { enabled });

  const self = selfEmployeeId ? 1 : 0;
  const total = roster.data?.totalCount ?? 0;
  const signedIn = (access.data?.activeAccountCount ?? 0) - self;
  const planned = (invitations.data?.scheduled ?? []).reduce((sum, item) => sum + item.people, 0);
  const steps: SetupStep[] = [
    // Fusion's team opens the company with a logo and colour; it's the company's own once someone there saves its brand.
    { key: "company", done: Boolean(tenant.data?.brandedAt) },
    { key: "organization", done: total > self },
    { key: "roles", done: Boolean(roles.data?.lastChange) },
    { key: "invite", done: (access.data?.invitePendingCount ?? 0) > 0 || signedIn > 0 || planned > 0 },
  ];
  const pending = enabled && (tenant.isLoading || roster.isLoading || access.isLoading || invitations.isLoading || roles.isLoading);
  return {
    pending,
    steps,
    doneCount: steps.filter((step) => step.done).length,
    open: steps.find((step) => !step.done)?.key ?? null,
    people: total,
    invited: (access.data?.invitePendingCount ?? 0) + Math.max(signedIn, 0),
    planned,
    roles: roles.data?.roles.length ?? 0,
  };
}
