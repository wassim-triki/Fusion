import type { Metadata } from "next";
import { readAddressCompany } from "@repo/auth/company-address";
import { InviteAcceptanceForm } from "./invite-acceptance-form";

export const metadata: Metadata = {
  title: "Accept Invite - Fusion",
  description: "Create your Fusion account.",
};

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return <InviteAcceptanceForm token={token ?? null} company={await readAddressCompany()} />;
}
