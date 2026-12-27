"use client";

import { useTranslations } from "next-intl";
import { FusionSymbol } from "@repo/ds/brand";
import { ThemeProvider } from "@repo/ds/shell";

/**
 * The Fusion team's own sign-in (B-878): the symbol at full size, the name of the place, the form straight on the
 * page, and one way out for someone who came for their company.
 */
export function TeamSignInFrame({
  language,
  companyHref,
  children,
}: {
  language: React.ReactNode;
  /** The companies' sign-in on Fusion's own address. */
  companyHref: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("auth.signIn.team");
  return (
    // Before any choice in Settings, so it follows the device's light or dark.
    <ThemeProvider defaultTheme="system">
      <div className="relative min-h-dvh overflow-hidden bg-background text-foreground">
        <span aria-hidden className="pointer-events-none">
          <FusionSymbol
            tone="ink"
            className="team-symbol absolute -end-[84px] -top-[176px] h-[400px] w-auto lg:-end-[9vw] lg:top-1/2 lg:h-[min(71vw,1100px)] lg:-translate-y-1/2"
          />
        </span>
        <div className="absolute start-3.5 top-6 z-10 lg:start-[calc(9vw-10px)]">{language}</div>
        <main className="relative flex min-h-dvh flex-col px-6 pt-54 pb-10 lg:ms-[9vw] lg:w-[420px] lg:justify-center lg:px-0 lg:py-20">
          <h1 className="mb-7 font-editorial text-[2.875rem] leading-[1.02] font-medium tracking-tight whitespace-pre lg:mb-9 lg:text-[4.25rem]">
            {t("title")}
          </h1>
          {children}
          <a
            href={companyHref}
            className="mt-6 self-center rounded-detail py-1 text-sm font-medium underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("company")}
          </a>
        </main>
      </div>
    </ThemeProvider>
  );
}
