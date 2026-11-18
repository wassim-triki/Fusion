"use client";

import { useMemo } from "react";
import { companyHomeKeys, createCompanyHomeApi } from "../company-home";
import { createPlatformApiClient } from "../platform";
import { useFusionViewer } from "../react/fusion-viewer";
import { useApiQuery } from "./useApiQuery";

export function useCompanyWorkWeek() {
  const { viewer } = useFusionViewer();
  const api = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);
  return useApiQuery(companyHomeKeys.workWeek(viewer?.tenantId ?? "none"), (signal) => api.workWeek(signal), {
    enabled: Boolean(viewer?.tenantId),
  });
}

/** The welcome on a joiner's Home (B-516). */
export function useMyWelcome(enabled = true) {
  const { viewer } = useFusionViewer();
  const api = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);
  return useApiQuery(companyHomeKeys.welcome(viewer?.tenantId ?? "none", viewer?.userId ?? "none"), (signal) => api.welcome(signal), {
    enabled: enabled && Boolean(viewer?.tenantId && viewer.employeeId), retry: false,
  });
}

/** The company's welcome message for Settings › Brand (B-516). */
export function useWelcomeMessage(enabled = true) {
  const { viewer } = useFusionViewer();
  const api = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);
  return useApiQuery(companyHomeKeys.welcomeMessage(viewer?.tenantId ?? "none"), (signal) => api.welcomeMessage(signal), {
    enabled: enabled && Boolean(viewer?.tenantId), retry: false,
  });
}

/** Around the company (D-114): the company's joiners, anniversaries and returns this week. */
export function useAroundTheCompany(enabled = true, days?: number) {
  const { viewer } = useFusionViewer();
  const api = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);
  return useApiQuery(companyHomeKeys.around(viewer?.tenantId ?? "none", viewer?.userId ?? "none", days), (signal) => api.around(signal, days), {
    enabled: enabled && Boolean(viewer?.tenantId && viewer.employeeId), retry: false, staleTime: 5 * 60_000,
  });
}

/** Who a refused person can ask, from their own company only. A failed read falls back to "your administrator". */
export function useCompanyAdministrators(enabled: boolean) {
  const { viewer } = useFusionViewer();
  const api = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);
  return useApiQuery(companyHomeKeys.administrators(viewer?.tenantId ?? "none"), (signal) => api.administrators(signal), {
    enabled: enabled && Boolean(viewer?.tenantId), retry: false,
  });
}
