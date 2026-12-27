import type { Metadata } from "next";

const title = "Sign in to Fusion";
const description = "Use the email your company invited.";

/** The companies' sign-in, on their addresses and on Fusion's own. */
export const COMPANY_SIGN_IN_METADATA: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Fusion" },
};
