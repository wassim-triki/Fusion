"use client";

import { useApiQuery } from "@repo/api/query";
import { tenantKeys } from "@/features/tenants/queries";
import {
  getFusionHealth,
  listCompanies,
  listCompanyActivity,
  type CompanyActivityFilter,
} from "./api";

/** Under `tenantKeys.all`, so every Platform write (resend, pause, modules…) refreshes Home and the sidebar too. */
export const companyKeys = {
  list: [...tenantKeys.all, "companies"] as const,
  activity: (filter: CompanyActivityFilter) =>
    [...tenantKeys.all, "company-activity", filter] as const,
};

/** Every company, shared by the sidebar and Home; `enabled` keeps it off for anyone without Platform access. */
export function useCompanies(enabled = true) {
  return useApiQuery(companyKeys.list, (signal) => listCompanies(signal), {
    enabled,
    staleTime: 30_000,
  });
}

/** Fusion's own services, asked again every minute while Home is open. */
export function useFusionHealth() {
  return useApiQuery(["fusion-health"], (signal) => getFusionHealth(signal), {
    refetchInterval: 60_000,
  });
}

export function useCompanyActivity(filter: CompanyActivityFilter) {
  return useApiQuery(companyKeys.activity(filter), (signal) =>
    listCompanyActivity(filter, signal)
  );
}
