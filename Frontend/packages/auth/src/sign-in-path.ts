/** The Fusion team's sign-in, on Fusion's own address; on a company's address, that company's. */
export const SIGN_IN_PATH = "/auth/signin";

/** The companies' sign-in on Fusion's own address (B-878); on a company's address it leads to that company's. */
export const COMPANY_SIGN_IN_PATH = "/auth/company";

/** Where someone signs in again: a company's person never lands on the Fusion team's page. */
export function signInPathFor(user: { tenantId: string | null } | null): string {
  return user?.tenantId ? COMPANY_SIGN_IN_PATH : SIGN_IN_PATH;
}
