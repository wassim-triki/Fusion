"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FusionSidebar, YourMenu, TopBarSearch, ViewingAsBar } from "@repo/auth";
import { AppShell, SettingsBreadcrumb, TopBar } from "@repo/ds/shell";
import { usePerformanceSettingsLabel } from "@/features/settings/performance-settings";
import { FusionNotificationBell } from "@/shell/fusion-notification-bell";
import { RecordCycleScopeProvider, useSelectedCycleId } from "@/features/performance/api/use-workspace";
import { YearSetupCrumbs } from "@/features/performance/components/year/year-setup";
import { PastYearBand } from "@/features/performance/components/year/year-picker";

export function PerformancePagesShell({ children }: { children: ReactNode }) {
  // The light-mode white working surface is applied via a `--background` token
  // override in globals.css (guarded to `:not(.dark)`), not a content class here.
  // The top bar carries no year (B-435): the Year page's title picks it, and a band on the page says when an ended
  // year is shown. Whether the top bar carries breadcrumbs is decided for all of Fusion (B-397). Inside Settings it
  // names the section.
  // usePathname omits the basePath; the optional prefix keeps this true either way.
  const performanceSettingsLabel = usePerformanceSettingsLabel();
  const pathname = usePathname() ?? "";
  const settingsSection = /^(?:\/performance)?\/settings(?:\/([^/?#]+))?$/.exec(pathname);
  const left = settingsSection ? (
    <SettingsBreadcrumb trail={["Performance", ...(settingsSection[1] ? [performanceSettingsLabel(settingsSection[1])] : [])]} />
  ) : /^(?:\/performance)?\/year\/setup$/.test(pathname) ? (
    <YearSetupCrumbs />
  ) : null;
  // 1:1s, Feedback and Settings belong to people, not years: no band there.
  const cycleFree = /^(?:\/performance)?\/(one-on-ones|feedback|settings|year\/setup)(\/|$)/.test(pathname);
  return (
    <RecordCycleScopeProvider>
      <AppShell sidebar={<PerformanceSidebarFrame activePath={pathname.replace(/^\/performance/, "") || "/"} />} notice={<ViewingAsBar />} banner={cycleFree ? null : <PastYearBand />} header={
          <TopBar left={left}>
            <TopBarSearch />
            <FusionNotificationBell />
          <YourMenu />
          </TopBar>
        }>
        {children}
      </AppShell>
    </RecordCycleScopeProvider>
  );
}

/** Inside the record scope, so the sidebar's pages follow the year being looked at. */
function PerformanceSidebarFrame({ activePath }: { activePath: string }) {
  const cycleId = useSelectedCycleId();
  return <FusionSidebar current="performance" activePath={activePath} cycleId={cycleId} />;
}
