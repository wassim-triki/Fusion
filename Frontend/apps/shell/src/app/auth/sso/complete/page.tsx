import { readAddressCompany } from "@repo/auth/company-address";
import { SsoComplete } from "./complete";

/** Where a provider sends the browser back (B-191), drawn in the company's look when on its address. */
export default async function Page() {
  return <SsoComplete company={await readAddressCompany()} />;
}
