/** Where a company lives and where one is opened. */
export function companyHref(tenantId: string): string {
  return `/companies/${tenantId}`;
}

export const OPEN_COMPANY_HREF = "/open";
