import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { brandCss, FUSION_BRAND } from "@repo/ds/brand";
import { directionOf } from "@repo/ds/i18n";
import { Providers } from "./providers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("frame.metadata");
  return { title: t("title"), description: t("description") };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The person's language, from the NEXT_LOCALE cookie their session writes. Every Platform screen is translated, so
  // the page says which language it is in.
  const locale = await getLocale();
  const dir = directionOf(locale);
  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      {/* Fusion's own area: its actions wear Fusion's yellow, not the app's amber (B-534, round 3 S3 b). */}
      <head>
        <style dangerouslySetInnerHTML={{ __html: brandCss(FUSION_BRAND.yellow) }} />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <NextIntlClientProvider>
          <Providers dir={dir}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
