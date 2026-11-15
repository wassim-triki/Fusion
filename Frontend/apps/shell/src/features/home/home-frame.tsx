"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AskFusion, FusionSidebar, YourMenu, TopBarSearch, ViewingAsBar } from "@repo/auth";
import { AppBreadcrumb, AppShell, ThemeProvider, TopBar } from "@repo/ds/shell";
import { ShellNotificationBell } from "./shell-notification-bell";

/** Session readiness only gates the content; the Fusion frame stays mounted. */
export function HomeFrame({ children }: { children: ReactNode }) {
  const t = useTranslations("ds.sidebar");
  return (
    <ThemeProvider>
      <AppShell
        sidebar={<FusionSidebar activePath="/" />}
        notice={<ViewingAsBar />}
        header={
          <TopBar left={<AppBreadcrumb appName={t("home")} pathname="/" navItems={[]} />}>
            <TopBarSearch />
            <AskFusion />
            <ShellNotificationBell />
            <YourMenu />
          </TopBar>
        }
      >
        {children}
      </AppShell>
    </ThemeProvider>
  );
}
