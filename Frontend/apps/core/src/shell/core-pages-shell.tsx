"use client";

import { useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AskFusion, FusionSidebar, Tours, YourMenu, TopBarSearch, ViewingAsBar } from "@repo/auth";
import { useFirstWeekTours } from "@/features/guide/first-week-tours";
import { useHowToTours } from "@/features/guide/how-to-tours";
import { useScreenTours } from "@/features/guide/screen-tours";
import { useSetupTours } from "@/features/guide/setup-tours";
import { AppShell, SettingsBreadcrumb, TopBar } from "@repo/ds/shell";
import { useCoreSettingsLabel } from "@/features/settings/core-settings";
import { AppBreadcrumb } from "@/shell/app-breadcrumb";
import { FusionNotificationBell } from "@/shell/fusion-notification-bell";

// The frame renders unconditionally — SSR and first client paint are identical.
// Loading only ever happens inside the content area (route loading boundary);
// the sidebar covers unknown auth state with
// its own pending treatment instead of hiding the whole shell.
export function CorePagesShell({ children }: { children: ReactNode }) {
  // usePathname omits the basePath; the optional prefix keeps this true either way.
  const coreSettingsLabel = useCoreSettingsLabel();
  const company = useTranslations("ds.settings")("company");
  const pathname = usePathname() ?? "";
  const setupTours = useSetupTours();
  const firstWeekTours = useFirstWeekTours();
  const screenTours = useScreenTours();
  const howToTours = useHowToTours();
  const tours = useMemo(
    () => [...setupTours, ...firstWeekTours, ...screenTours, ...howToTours],
    [setupTours, firstWeekTours, screenTours, howToTours],
  );
  const settingsSection = /^(?:\/core)?\/settings(?:\/([^/?#]+))?$/.exec(pathname);
  const breadcrumb = settingsSection ? (
    <SettingsBreadcrumb trail={[company, ...(settingsSection[1] ? [coreSettingsLabel(settingsSection[1])] : [])]} />
  ) : (
    <AppBreadcrumb />
  );
  return (
    <AppShell
      sidebar={<FusionSidebar current="core" activePath={pathname.replace(/^\/core/, "") || "/"} />}
      notice={<ViewingAsBar />}
      header={
        <TopBar left={breadcrumb}>
          <TopBarSearch />
          <AskFusion />
          <Tours tours={tours} />
          <FusionNotificationBell />
          <YourMenu />
        </TopBar>
      }
    >
      {children}
    </AppShell>
  );
}
