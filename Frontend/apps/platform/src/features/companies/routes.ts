/** Where a company lives and where one is opened; the record and the stepper until B-562 and B-563 replace them. */
export function companyHref(tenantId: string): string {
  return `/tenants/${tenantId}`;
}

export const OPEN_COMPANY_HREF = "/tenants/new";
