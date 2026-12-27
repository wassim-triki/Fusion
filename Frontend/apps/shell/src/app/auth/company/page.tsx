import { redirect } from "next/navigation";
import { SignInPage } from "@repo/auth";
import { readAddressCompany } from "@repo/auth/company-address";
import { COMPANY_SIGN_IN_METADATA } from "@/lib/sign-in-metadata";

export const metadata = COMPANY_SIGN_IN_METADATA;

/** The companies' sign-in on Fusion's own address (B-878): the email finds the company's. A company has its own. */
export default async function Page() {
  if (await readAddressCompany()) redirect("/auth/signin");
  return <SignInPage />;
}
