/** Where a company lives and where one is opened; the company's page is still the old record until B-563 replaces it. */
export function companyHref(tenantId: string): string {
  return `/tenants/${tenantId}`;
}

export const OPEN_COMPANY_HREF = "/open";
