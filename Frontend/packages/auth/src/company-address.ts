import { headers } from "next/headers";
import { companyFromHost } from "@repo/api";

/** Fusion's own host, without a port; a company's address is one label in front of it (B-542). */
export function fusionHost(): string {
  return process.env.FUSION_HOST || "localhost";
}

/** The company this request's address names, for a page before sign-in to wear and offer its ways in. */
export async function readAddressCompany(): Promise<string | null> {
  const list = await headers();
  return companyFromHost(
    list.get("x-forwarded-host") ?? list.get("host"),
    fusionHost()
  );
}
