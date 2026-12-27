import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInPage } from "@repo/auth";
import { readAddressCompany } from "@repo/auth/company-address";
import { matchesRouteSegment } from "@/middleware";
import { COMPANY_SIGN_IN_METADATA } from "@/lib/sign-in-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return (await readAddressCompany()) ? COMPANY_SIGN_IN_METADATA : { title: "Fusion back office" };
}

/**
 * A company's address signs its people in; Fusion's own signs in the Fusion team (B-878). Someone on their way to a
 * page only companies have goes to the companies' sign-in.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const company = await readAddressCompany();
  const { callbackUrl } = await searchParams;
  if (!company && typeof callbackUrl === "string" && isCompanyPage(callbackUrl)) {
    redirect(`/auth/company?${new URLSearchParams({ callbackUrl }).toString()}`);
  }
  return <SignInPage company={company} team={!company} />;
}

function isCompanyPage(callbackUrl: string): boolean {
  const path = callbackUrl.split(/[?#]/)[0] ?? "";
  return path.startsWith("/") && path !== "/" && !matchesRouteSegment(path, "/platform");
}
