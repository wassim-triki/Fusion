"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, ChevronRight, Clock, History, Home, Pause, Plus, Settings2, type IconComponent } from "@repo/ds/icons";
import { canAccessPlatform, useAuth } from "@repo/auth";
import { FusionLockup } from "@repo/ds/brand";
import { ShellUserPanel } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { cn } from "@repo/ds/lib/utils";
import { buildShellUrl } from "@/lib/shell-url";
import { CompanyTile } from "@/features/companies/company-tile";
import { useCompanies } from "@/features/companies/queries";
import { markOf, needsCount } from "@/features/companies/model";
import { companyHref, OPEN_COMPANY_HREF } from "@/features/companies/routes";

const MARK_ICON: Record<"bad" | "warn" | "paused", { icon: IconComponent; className: string }> = {
  bad: { icon: AlertTriangle, className: "text-destructive" },
  warn: { icon: Clock, className: "text-warning" },
  paused: { icon: Pause, className: "text-sidebar-foreground/60" },
};

/**
 * Platform's sidebar (B-556): Home and Activity, then the companies themselves with what needs looking at,
 * and opening a new one at the end. Archived companies leave the list; Home still shows them.
 */
export function PlatformSidebar() {
  const t = useTranslations("frame");
  const sidebar = useTranslations("ds.sidebar");
  const activePath = usePathname().replace(/^\/platform/, "") || "/";
  const { user, logout, isLoading } = useAuth();
  const allowed = canAccessPlatform(user);
  const companies = useCompanies(allowed);
  const [open, setOpen] = useState(true);
  const listed = (companies.data ?? [])
    .filter((company) => company.standing !== "Archived" && !company.sandbox)
    .sort((a, b) => a.name.localeCompare(b.name));
  const needs = companies.data ? needsCount(companies.data) : undefined;

  return (
    <aside className="flex h-screen w-[264px] shrink-0 flex-col gap-0.5 border-e border-sidebar-border bg-sidebar px-3 pt-[18px] pb-3.5 text-sidebar-foreground">
      <div className="mb-[18px] flex flex-col items-start gap-1.5 px-2.5">
        <FusionLockup tone="full" className="h-[22px] w-auto dark:hidden" />
        <FusionLockup className="hidden h-[22px] w-auto dark:block" />
        <span className="type-meta text-sidebar-foreground/60">{t("platform")}</span>
      </div>

      {isLoading ? (
        <div aria-busy aria-label={t("loading")} className="flex flex-col gap-2 px-2.5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : allowed ? (
        <nav aria-label={t("platform")} className="-mx-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3">
          <NavRow href="/" active={activePath === "/"} icon={Home} label={t("nav.home")} count={needs || undefined} />
          <NavRow href="/activity" active={activePath === "/activity"} icon={History} label={t("nav.activity")} />

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="mt-2.5 flex items-center gap-2 border-t border-sidebar-border px-3 pt-[18px] pb-1.5 text-start type-label"
          >
            <span>{t("nav.companies")}</span>
            {companies.data ? <span className="type-meta tabular-nums text-sidebar-foreground/60">{listed.length}</span> : null}
            <ChevronRight className={cn("ms-auto size-3.5 text-sidebar-foreground/60 transition-transform", open && "rotate-90")} />
          </button>

          {open ? (
            <>
              {companies.isLoading
                ? Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="mx-3 my-1.5 h-5" />)
                : listed.map((company) => {
                    const href = companyHref(company.tenantId);
                    const mark = markOf(company);
                    const Mark = mark?.tone ? MARK_ICON[mark.tone] : null;
                    return (
                      <SubRow key={company.tenantId} href={href} active={activePath.startsWith(href)}>
                        <CompanyTile company={company} size="xs" className={cn(company.standing === "Paused" && "opacity-50")} />
                        <span className="min-w-0 truncate">{company.name}</span>
                        {Mark ? <Mark.icon aria-label={t(`marks.${mark!.kind}`)} className={cn("ms-auto size-3.5 shrink-0", Mark.className)} /> : null}
                      </SubRow>
                    );
                  })}
              <SubRow href={OPEN_COMPANY_HREF} active={activePath === OPEN_COMPANY_HREF}>
                <span className="grid size-6 shrink-0 place-items-center rounded-detail border border-dashed border-sidebar-foreground/25">
                  <Plus className="size-3.5" />
                </span>
                <span>{t("nav.open")}</span>
              </SubRow>
            </>
          ) : null}
        </nav>
      ) : (
        <div className="flex-1" />
      )}

      <div className="mt-auto border-t border-sidebar-border pt-3">
        <ShellUserPanel
          collapsed={false}
          pending={isLoading}
          name={user?.fullName}
          secondaryLabel={t("fusion")}
          // Fusion Settings (Preferences only for a platform administrator) is served by the shell.
          links={[{ label: sidebar("settings"), href: "/settings", icon: Settings2 }]}
          onSignOut={async () => {
            await logout();
            window.location.assign(buildShellUrl("/auth/signin"));
          }}
        />
      </div>
    </aside>
  );
}

function NavRow({
  href,
  active,
  icon: Icon,
  label,
  count,
}: {
  href: string;
  active: boolean;
  icon: IconComponent;
  label: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-control px-3 py-[9px] type-label outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent"
      )}
    >
      {active ? <span className="absolute -start-3 top-2.5 bottom-2.5 w-[3px] rounded-e-full bg-sidebar-primary" /> : null}
      <Icon className="size-[18px] shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined ? (
        <span className="grid h-5 min-w-[22px] place-items-center rounded-detail bg-sidebar-accent px-1 type-meta-strong tabular-nums">
          {count}
        </span>
      ) : null}
    </Link>
  );
}

function SubRow({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-control px-3 py-1.5 type-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
      )}
    >
      {active ? <span className="absolute -start-3 top-1.5 bottom-1.5 w-[3px] rounded-e-full bg-sidebar-primary" /> : null}
      {children}
    </Link>
  );
}
