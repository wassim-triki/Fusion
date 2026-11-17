"use client";

import { useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AskFusion, FusionSidebar, Tours, YourMenu, TopBarSearch, ViewingAsBar } from "@repo/auth";
import { useGoalsTour } from "@/features/performance/components/goals/goals-tour";
import { useYearSetupTour } from "@/features/performance/components/year/year-setup-tour";
import { useScreenTours } from "@/features/performance/components/screen-tours";
import { AppShell, BreadcrumbOverridesProvider, SettingsBreadcrumb, TopBar } from "@repo/ds/shell";
import { usePerformanceSettingsLabel } from "@/features/settings/performance-settings";
import { FusionNotificationBell } from "@/shell/fusion-notification-bell";
import { RecordCycleScopeProvider, useSelectedCycleId } from "@/features/performance/api/use-workspace";
import { PerformanceBreadcrumb } from "@/shell/performance-breadcrumb";
import { PastYearBand } from "@/features/performance/components/year/year-picker";

export function PerformancePagesShell({ children }: { children: ReactNode }) {
  // The light-mode white working surface is applied via a `--background` token
  // override in globals.css (guarded to `:not(.dark)`), not a content class here.
  // The top bar carries where the page sits, never the year (D-119, B-435): the Year page's title picks the year, and a
  // band on the page says when an ended year is shown. Inside Settings it names the section.
  // usePathname omits the basePath; the optional prefix keeps this true either way.
  const performanceSettingsLabel = usePerformanceSettingsLabel();
  const pathname = usePathname() ?? "";
  const settingsSection = /^(?:\/performance)?\/settings(?:\/([^/?#]+))?$/.exec(pathname);
  const left = settingsSection ? (
    <SettingsBreadcrumb trail={["Performance", ...(settingsSection[1] ? [performanceSettingsLabel(settingsSection[1])] : [])]} />
  ) : (
    <PerformanceBreadcrumb />
  );
  // 1:1s, Feedback and Settings belong to people, not years: no band there.
  const goalsTour = useGoalsTour();
  const yearSetupTour = useYearSetupTour();
  const screenTours = useScreenTours();
  const tours = useMemo(() => [goalsTour, yearSetupTour, ...screenTours], [goalsTour, yearSetupTour, screenTours]);
  const cycleFree = /^(?:\/performance)?\/(one-on-ones|feedback|settings|year\/setup)(\/|$)/.test(pathname);
  return (
    <RecordCycleScopeProvider>
      <BreadcrumbOverridesProvider>
      <AppShell sidebar={<PerformanceSidebarFrame activePath={pathname.replace(/^\/performance/, "") || "/"} />} notice={<ViewingAsBar />} banner={cycleFree ? null : <PastYearBand />} header={
          <TopBar left={left}>
            <TopBarSearch />
            <AskFusion />
            <Tours tours={tours} />
            <FusionNotificationBell />
          <YourMenu />
          </TopBar>
        }>
        {children}
      </AppShell>
      </BreadcrumbOverridesProvider>
    </RecordCycleScopeProvider>
  );
}

/** Inside the record scope, so the sidebar's pages follow the year being looked at. */
function PerformanceSidebarFrame({ activePath }: { activePath: string }) {
  const cycleId = useSelectedCycleId();
  return <FusionSidebar current="performance" activePath={activePath} cycleId={cycleId} />;
}
