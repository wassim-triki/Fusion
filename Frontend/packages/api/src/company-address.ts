// Every company signs in at its own address (B-542): its slug under Fusion's domain, `carthage.fusion.example`, beside
// Fusion's own `app.fusion.example` (D-153); locally `carthage.localhost:3000` and `localhost:3000`. Nothing about the company is stored in the browser or carried in a query.

/** The header the shell's `/api` proxy names the address's company in; the services read it, never a client's own. */
export const COMPANY_ADDRESS_HEADER = "x-fusion-company";

/** Fusion's own names under its domain, never a company's (`Tenant.ReservedSlugs`). */
const RESERVED = ["app", "mail", "www"];

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * The company an address names: the one label in front of Fusion's domain (`fusionHost`, without a port), or null on
 * Fusion's own address or any other host.
 */
export function companyFromHost(
  host: string | null | undefined,
  fusionHost: string
): string | null {
  const hostname = host?.trim().toLowerCase().replace(/:\d+$/, "");
  const base = fusionHost.trim().toLowerCase().replace(/:\d+$/, "");
  if (!hostname || !base || !hostname.endsWith(`.${base}`)) return null;
  const label = hostname.slice(0, -(base.length + 1));
  return label.length >= 2 && label.length <= 63 && LABEL.test(label) && !RESERVED.includes(label)
    ? label
    : null;
}
