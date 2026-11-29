"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, ChevronDown, Clock, History, Home, Pause, Plus, type IconComponent } from "@repo/ds/icons";
import { canAccessPlatform, useAuth } from "@repo/auth";
import { FusionSymbol } from "@repo/ds/brand";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import {
  SidebarActiveMark,
  SidebarCount,
  SidebarDivider,
  SidebarFrame,
  sidebarRowClass,
  withSidebarTooltip,
} from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { CompanyTile } from "@/features/companies/company-tile";
import { useCompanies } from "@/features/companies/queries";
import { markOf, needsCount } from "@/features/companies/model";
import { companyHref, OPEN_COMPANY_HREF } from "@/features/companies/routes";

const MARK_ICON: Record<"bad" | "warn" | "paused", { icon: IconComponent; className: string; dot: string }> = {
  bad: { icon: AlertTriangle, className: "text-destructive", dot: "bg-destructive" },
  warn: { icon: Clock, className: "text-warning", dot: "bg-warning" },
  paused: { icon: Pause, className: "text-muted-foreground", dot: "bg-muted-foreground" },
};

/**
 * Platform's sidebar (B-556) on the frame every app shares (B-595): Home and Activity, then the companies themselves
 * with what needs looking at, and opening a new one at the end. Folded, each company is its tile with its mark as a
 * dot. Archived companies leave the list; Home still shows them.
 */
export function PlatformSidebar() {
  const t = useTranslations("frame");
  const activePath = usePathname().replace(/^\/platform/, "") || "/";
  const { user, isLoading } = useAuth();
  const allowed = canAccessPlatform(user);
  const companies = useCompanies(allowed);
  const [open, setOpen] = useState(true);
  const listed = (companies.data ?? [])
    .filter((company) => company.standing !== "Archived" && !company.sandbox)
    .sort((a, b) => a.name.localeCompare(b.name));
  const needs = companies.data ? needsCount(companies.data) : undefined;

  return (
    <SidebarFrame
      mark={<FusionSymbol className="h-5 w-auto" />}
      markClassName="bg-inlay"
      title="Fusion"
      subtitle={t("platform")}
      label={t("platform")}
    >
      {(collapsed) =>
        isLoading ? (
          <div aria-busy aria-label={t("loading")} className="flex flex-col gap-2 px-2.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-6 w-full" />
            ))}
          </div>
        ) : allowed ? (
          <>
            <Row href="/" active={activePath === "/"} collapsed={collapsed} label={t("nav.home")} count={needs}>
              <Home className="size-4 shrink-0" />
            </Row>
            <Row href="/activity" active={activePath === "/activity"} collapsed={collapsed} label={t("nav.activity")} className="mt-0.5">
              <History className="size-4 shrink-0" />
            </Row>

            <SidebarDivider />

            {!collapsed ? (
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-start text-sm font-semibold text-foreground transition-colors hover:bg-inlay/60"
              >
                <span className="flex-1 truncate">{t("nav.companies")}</span>
                {companies.data ? <span className="text-xs font-medium tabular-nums text-muted-foreground">{listed.length}</span> : null}
                <ChevronDown
                  aria-hidden
                  className={cn("size-3.5 text-muted-foreground transition-transform duration-150", !open && "-rotate-90 rtl:rotate-90")}
                />
              </button>
            ) : null}

            {open || collapsed ? (
              <ul className={cn("flex flex-col gap-0.5", !collapsed && "ps-3")}>
                {companies.isLoading
                  ? Array.from({ length: 4 }).map((_, index) => (
                      <li key={index} className={cn("flex items-center gap-3 px-2.5 py-2", collapsed && "justify-center")}>
                        <Skeleton className="size-5 shrink-0 rounded-detail" />
                        {!collapsed ? <Skeleton className="h-4 flex-1" /> : null}
                      </li>
                    ))
                  : listed.map((company) => {
                      const href = companyHref(company.tenantId);
                      const mark = markOf(company);
                      const Mark = mark?.tone ? MARK_ICON[mark.tone] : null;
                      const markLabel = mark ? t(`marks.${mark.kind}`) : null;
                      return (
                        <li key={company.tenantId}>
                          <Row
                            href={href}
                            active={activePath.startsWith(href)}
                            collapsed={collapsed}
                            label={markLabel ? `${company.name}: ${markLabel}` : company.name}
                            text={company.name}
                            end={
                              Mark && !collapsed ? (
                                <Mark.icon aria-label={markLabel ?? undefined} className={cn("size-3.5 shrink-0", Mark.className)} />
                              ) : null
                            }
                          >
                            <CompanyTile company={company} size="xs" className={cn(company.standing === "Paused" && "opacity-50")} />
                            {Mark && collapsed ? (
                              <span aria-hidden className={cn("absolute top-1 inset-e-1 size-1.5 rounded-full", Mark.dot)} />
                            ) : null}
                          </Row>
                        </li>
                      );
                    })}
                <li>
                  <Row href={OPEN_COMPANY_HREF} active={activePath === OPEN_COMPANY_HREF} collapsed={collapsed} label={t("nav.open")}>
                    <span className="grid size-5 shrink-0 place-items-center rounded-detail border border-dashed border-muted-foreground/40">
                      <Plus className="size-3" />
                    </span>
                  </Row>
                </li>
              </ul>
            ) : null}
          </>
        ) : null
      }
    </SidebarFrame>
  );
}

/** One row in the shared sidebar's look: its icon, its name (a tooltip once folded), and a count or mark at the end. */
function Row({
  href,
  active,
  collapsed,
  label,
  text = label,
  count,
  end,
  className,
  children,
}: {
  href: string;
  active: boolean;
  collapsed: boolean;
  /** The row's full name: the tooltip and accessible name once folded. */
  label: string;
  /** What the open row reads, when shorter than the label. */
  text?: string;
  count?: number;
  end?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return withSidebarTooltip(
    collapsed,
    count ? `${label} ${count}` : label,
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(sidebarRowClass(active, collapsed), "outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      <SidebarActiveMark active={active} />
      {children}
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{text}</span> : null}
      {end}
      <SidebarCount value={count} collapsed={collapsed} />
    </Link>,
  );
}
