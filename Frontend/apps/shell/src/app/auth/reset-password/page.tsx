import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetPasswordPage } from "@repo/auth";
import { readAddressCompany } from "@repo/auth/company-address";

export const metadata: Metadata = {
  title: "Choose a new password - Fusion",
  // The address carries a one-time link until the page takes it out.
  referrer: "no-referrer",
};

export default async function Page() {
  return (
    <Suspense>
      <ResetPasswordPage company={await readAddressCompany()} />
    </Suspense>
  );
}
