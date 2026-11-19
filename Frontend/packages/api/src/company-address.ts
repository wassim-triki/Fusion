// Every company signs in at its own address (B-542): its slug under Fusion's host, `carthage.fusion.example`, locally
// `carthage.localhost:3000`. Nothing about the company is stored in the browser or carried in a query.

/** The header the shell's `/api` proxy names the address's company in; the services read it, never a client's own. */
export const COMPANY_ADDRESS_HEADER = "x-fusion-company";

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * The company an address names: the one label in front of Fusion's host (`fusionHost`, without a port), or null on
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
  return label.length >= 2 && label.length <= 63 && LABEL.test(label)
    ? label
    : null;
}
