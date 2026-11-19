import { Suspense } from "react";
import type { Metadata } from "next";
import { readAddressCompany } from "@repo/auth/company-address";
import { ActivateInvitation } from "./activate-invitation";

export const metadata: Metadata = {
  title: "Create administrator account - Fusion",
};

export default async function Page() {
  return (
    <Suspense>
      <ActivateInvitation company={await readAddressCompany()} />
    </Suspense>
  );
}
