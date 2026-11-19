import { Suspense } from "react";
import type { Metadata } from "next";
import { ForgotPasswordPage } from "@repo/auth";
import { readAddressCompany } from "@repo/auth/company-address";

export const metadata: Metadata = {
  title: "Reset your password - Fusion",
};

export default async function Page() {
  return (
    <Suspense>
      <ForgotPasswordPage company={await readAddressCompany()} />
    </Suspense>
  );
}
