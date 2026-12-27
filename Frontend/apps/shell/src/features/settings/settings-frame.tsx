"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AskFusion, FusionSidebar, YourMenu, TopBarSearch, useAuth, ViewingAsBar, signInPathFor } from "@repo/auth";
import { AppShell, SettingsBreadcrumb, ThemeProvider, TopBar } from "@repo/ds/shell";
import { ShellNotificationBell } from "@/features/home/shell-notification-bell";

/** The frame of the shell's personal settings pages (Preferences, Notifications). */
export function SettingsFrame({ trail, children }: { trail: readonly string[]; children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const lastUser = useRef(user);
  useEffect(() => {
    if (user) lastUser.current = user;
    else if (!isLoading) window.location.replace(signInPathFor(lastUser.current));
  }, [isLoading, user]);

  return (
    <ThemeProvider>
      <AppShell
        sidebar={<FusionSidebar activePath={pathname} />}
        notice={<ViewingAsBar />}
        header={
          <TopBar left={<SettingsBreadcrumb trail={trail} />}>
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
