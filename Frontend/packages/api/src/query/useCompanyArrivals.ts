"use client";

import { useMemo, useState } from "react";
import {
  coreWorkforcePaths,
  coreWorkforceQueryKeys,
  type WorkforceAccessRosterSummaryDto,
  type WorkforceAccessState,
  type WorkforceAccessSubjectSummaryDto,
} from "../core-workforce";
import { coreWorkforceAccessPaths, type WorkforceRemindPendingResponseDto } from "../core-workforce-access";
import { createPlatformApiClient } from "../platform";
import { useApiQuery } from "./useApiQuery";

/** How often the count is read while Home is open, so someone coming in shows within moments. */
const POLL_MS = 10_000;
const PAGE = 100;
/** The most people drawn; a bigger company is drawn as a share of each group. */
export const ARRIVALS_SHOWN = 400;

export interface ArrivingPerson {
  id: string;
  key: string;
  name: string;
  job: string | null;
  reports: number;
  /** Has signed in. */
  here: boolean;
  /** Has an invitation waiting. */
  invited: boolean;
}

export interface CompanyArrivals {
  loading: boolean;
  /** Unknown (refused or failed): Home goes on without it. */
  known: boolean;
  total: number;
  here: number;
  waiting: number;
  uninvited: number;
  people: ArrivingPerson[];
  remind: () => Promise<WorkforceRemindPendingResponseDto>;
}

/** Who has come into Fusion and who is still to come, for the administrator's Home once the company is set up. */
export function useCompanyArrivals(enabled: boolean): CompanyArrivals {
  const client = useMemo(() => createPlatformApiClient(), []);
  const summary = useApiQuery(
    coreWorkforceQueryKeys.accessSubjectsSummary(),
    (signal) => client.get<WorkforceAccessRosterSummaryDto>(coreWorkforcePaths.accessSubjectsSummary(), { signal }),
    // Nobody left to wait for: the count is still.
    { enabled, refetchInterval: (query) => (query.state.data && query.state.data.invitePendingCount + query.state.data.notInvitedCount === 0 ? false : POLL_MS) },
  );
  const here = summary.data?.activeAccountCount ?? 0;
  const waiting = summary.data?.invitePendingCount ?? 0;
  const uninvited = summary.data?.notInvitedCount ?? 0;
  const total = here + waiting + uninvited;
  // The last people read stay on screen while the next read runs, so the crowd never blinks when someone comes in.
  const [last, setLast] = useState<ArrivingPerson[]>([]);
  const roster = useApiQuery(
    [...coreWorkforceQueryKeys.all(), "arrivals", here, waiting, uninvited],
    async (signal) => {
      const share = Math.min(1, ARRIVALS_SHOWN / total);
      const groups: [WorkforceAccessState, number][] = [["ActiveAccount", here], ["InvitePending", waiting], ["NotInvited", uninvited]];
      const pages = groups.flatMap(([access, count]) => {
        const wanted = count ? Math.max(1, Math.round(count * share)) : 0;
        return Array.from({ length: Math.ceil(wanted / PAGE) }, (_, index) => ({ access, page: index + 1, keep: Math.min(PAGE, wanted - index * PAGE) }));
      });
      const read = await Promise.all(
        pages.map(async ({ access, page, keep }) => {
          const query = new URLSearchParams({ access, page: String(page), pageSize: String(PAGE) });
          const result = await client.get<{ items: WorkforceAccessSubjectSummaryDto[] }>(`${coreWorkforcePaths.accessSubjects()}?${query}`, { signal });
          return result.items.slice(0, keep);
        }),
      );
      const people = read.flat().map((person) => ({
        id: person.employeeId,
        key: person.stableEmployeeKey,
        name: person.displayName,
        job: person.jobTitle,
        reports: person.directReportCount,
        here: person.accessState === "ActiveAccount",
        invited: person.accessState === "InvitePending",
      }));
      setLast(people);
      return people;
    },
    { enabled: enabled && total > 1, staleTime: 5 * 60_000 },
  );
  return {
    loading: enabled && summary.isLoading,
    known: Boolean(summary.data) && !(roster.error && !last.length),
    total,
    here,
    waiting,
    uninvited,
    people: roster.data ?? last,
    remind: () => client.post<WorkforceRemindPendingResponseDto>(coreWorkforceAccessPaths.remind(), {}),
  };
}

