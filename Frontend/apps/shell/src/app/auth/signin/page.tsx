import { SignInPage } from "@repo/auth";
import { readAddressCompany } from "@repo/auth/company-address";

export default async function Page() {
  return <SignInPage company={await readAddressCompany()} />;
}
