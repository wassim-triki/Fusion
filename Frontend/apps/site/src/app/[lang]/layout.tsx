import { Html } from "@/site/html";

/** French and Arabic live under `/fr` and `/ar`; English is the root (D-153). */
export type Other = "fr" | "ar";

export const dynamicParams = false;

export function generateStaticParams(): { lang: Other }[] {
  return [{ lang: "fr" }, { lang: "ar" }];
}

export default async function LocalizedLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  return <Html lang={(await params).lang as Other}>{children}</Html>;
}
