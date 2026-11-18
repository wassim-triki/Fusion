import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in to Fusion",
  description: "Use the email your company invited.",
  openGraph: { title: "Sign in to Fusion", description: "Use the email your company invited.", siteName: "Fusion" },
};

export default function AuthSignInLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
