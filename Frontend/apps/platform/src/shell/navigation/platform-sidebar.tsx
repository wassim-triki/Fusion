"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Settings2, Shield } from "@repo/ds/icons";
import { canAccessPlatform, useAuth } from "@repo/auth";
import { FusionLockup, FusionSymbol } from "@repo/ds/brand";
import { ModuleSidebar, ShellUserPanel } from "@repo/ds/shell";
import { usePlatformNav } from "@/shell/navigation/use-platform-nav";
import { buildShellUrl } from "@/lib/shell-url";

export function PlatformSidebar() {
  const t = useTranslations("frame");
  const sidebar = useTranslations("ds.sidebar");
  const pathname = usePathname();
  const activePath = pathname.replace(/^\/platform/, "") || "/";
  const { user, logout, isLoading } = useAuth();
  const hasPlatformAccess = canAccessPlatform(user);
  const nav = usePlatformNav();

  return (
    <ModuleSidebar
      brandTitle="Fusion Platform"
      brandIcon={Shield}
      // Fusion's own area wears Fusion's logo (B-534, round 3 S3 b).
      brandMark={(collapsed) =>
        collapsed ? (
          <>
            <FusionSymbol tone="full" className="h-8 w-auto dark:hidden" />
            <FusionSymbol className="hidden h-8 w-auto dark:block" />
          </>
        ) : (
          <span className="flex flex-col items-start gap-1.5">
            <FusionLockup tone="full" className="h-[22px] w-auto dark:hidden" />
            <FusionLockup className="hidden h-[22px] w-auto dark:block" />
            <span className="text-xs text-sidebar-foreground/60">{t("platform")}</span>
          </span>
        )
      }
      activePath={activePath}
      sections={hasPlatformAccess ? [nav] : []}
      contextLabel={hasPlatformAccess ? t("platformAccess") : undefined}
      pending={isLoading}
      userPanel={(collapsed) => (
        <ShellUserPanel
          collapsed={collapsed}
          pending={isLoading}
          name={user?.fullName}
          secondaryLabel={user?.roles?.[0]}
          // Fusion Settings (Preferences only for a platform administrator) is served by the shell.
          links={[{ label: sidebar("settings"), href: "/settings", icon: Settings2 }]}
          onSignOut={async () => {
            await logout();
            window.location.assign(buildShellUrl("/auth/signin"));
          }}
        />
      )}
    />
  );
}
