"use client";

import { useCallback, useMemo } from "react";
import {
  corePeopleQueryKeys,
  createCorePeopleApi,
  createPlatformApiClient,
  type PeopleExportFormat,
  type PeopleQueryParams,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { useAuth } from "@repo/auth";
import { canAccessEmployeeProfile } from "@/lib/employee-roster-access";

export { useInvitationMutations, useInvitationPlan } from "@repo/auth/invitations";

function usePeopleApi() {
  const client = useMemo(() => createPlatformApiClient(), []);
  return useMemo(() => createCorePeopleApi(client), [client]);
}

/** Everyone in the company as any colleague sees them (D-28). */
export function usePeopleDirectory(enabled = true) {
  const api = usePeopleApi();
  const { user, isAuthenticated, isLoading } = useAuth();
  return useApiQuery(
    corePeopleQueryKeys.directory(),
    useCallback((signal) => api.directory(signal), [api]),
    { enabled: enabled && !isLoading && isAuthenticated && canAccessEmployeeProfile(user) }
  );
}

/** People as filtered, as a file the server builds with only what the viewer may see. */
export function usePeopleExport(params: PeopleQueryParams) {
  const api = usePeopleApi();
  return useCallback(
    async (format: "csv" | "xlsx") => {
      const serverFormat: PeopleExportFormat = format === "xlsx" ? "Xlsx" : "Csv";
      const blob = await api.exportPeople(serverFormat, params);
      const day = new Date().toISOString().slice(0, 10);
      return { blob, fileName: `People ${day}.${format}` };
    },
    [api, params]
  );
}
