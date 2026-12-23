import type { Metadata } from "next";
import { Suspense } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { directionOf } from "@repo/ds/i18n";
import { BRAND_COOKIE } from "@repo/ds/brand";
import { cookies } from "next/headers";
import "./globals.css";
import { PageProgressBar } from "../components/page-progress-bar";
import { ShellBrandStyle } from "./auth/shell-brand-style";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Fusion",
  description: "Fusion HR: move your HR out of the spreadsheet.",
  // The icons and the link preview are the app folder's icon.svg, apple-icon.png and opengraph-image.png (brand/).
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The person's language, from the NEXT_LOCALE cookie their session writes (the last language used on this browser
  // before sign-in). Every shell screen speaks it, so the page does too.
  const locale = await getLocale();
  const dir = directionOf(locale);
  const cookieStore = await cookies();
  const brandCookie = cookieStore.get("ey_hr_authenticated")?.value === "true"
    ? cookieStore.get(BRAND_COOKIE)?.value
    : undefined;
  return (
    // next-themes sets the appearance class on <html> before hydration (Settings › Preferences).
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <ShellBrandStyle cookie={brandCookie} />
        <Suspense fallback={null}>
          <PageProgressBar />
        </Suspense>
        <NextIntlClientProvider>
          <Providers dir={dir}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
