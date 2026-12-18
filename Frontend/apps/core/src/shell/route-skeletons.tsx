"use client";

import { canAccessCoreTeam, canAccessOwnCoreProfile, canViewCoreReports, useAuth } from "@repo/auth";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  PageContainer,
  PageHeader,
  PageLoading,
  PageSkeleton,
  SettingsSkeleton,
  TeamBandSkeleton,
} from "@repo/ds/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkerProfileSkeleton } from "@/features/people/components/worker-profile/worker-profile-skeleton";
import { PeopleSkeleton } from "@/features/people/components/people-page-skeleton";
import { ListSkeleton, PeopleChartSkeleton, PlanSkeleton, UnitsChartSkeleton } from "@/features/organization/components/organization-skeletons";
import { InviteSkeleton } from "@/features/people/components/invite-people";
import { AddPersonSkeleton } from "@/features/people/components/add-person";
import { ImportDropSkeleton, ImportRouteSkeleton } from "@/features/company-import/components/import-skeleton";
import { sectionShape } from "@/features/settings/section-skeletons";
import { cn } from "@repo/ds";

// ── Route skeleton registry ─────────────────────────────────────────────────
// One dedicated loading skeleton per route, shared by every loading surface:
// the (pages) route loading boundary, the workspace access hold,
// and the pages' own loading branches. All three render the SAME component for
// a given route, so the user sees exactly one skeleton from first paint to
// content — never a generic phase swapping into a dedicated one.
//
// Import static presentation only, never feature queries or page modules.

export function getCorePathname(pathname: string): string {
  const nextPath = pathname.replace(/^\/core(?=\/|$)/, "");
  return nextPath || "/";
}

interface TitledPageLoadingProps {
  title: string;
  description?: string;
  rows?: number;
  label?: string;
  className?: string;
}

/** Standard "real title + content rows" loading page. */
export function TitledPageLoading({
  title,
  description,
  rows = 6,
  label,
  className = "space-y-6",
}: TitledPageLoadingProps) {
  const t = useTranslations("frame.skeletons");
  return (
    <PageContainer width="wide" className={className}>
      <PageHeader title={title} description={description} />
      <PageLoading
        rows={rows}
        label={label ?? t("loadingTitle", { title: title.toLowerCase() })}
      />
    </PageContainer>
  );
}

/** Core HR's home forwards most people to their team or profile: draw where they will land, once that's known. */
function CoreHomeSkeleton() {
  const { user } = useAuth();
  if (user && !canViewCoreReports(user)) {
    if (canAccessCoreTeam(user)) return <TeamPageSkeleton />;
    if (canAccessOwnCoreProfile(user)) return <MyProfilePageSkeleton />;
  }
  return <OverviewPageSkeleton />;
}

export function OverviewPageSkeleton() {
  const t = useTranslations("frame.skeletons");
  return (
    <PageContainer width="wide" className="space-y-6">
      <div className="flex items-center gap-4" role="status" aria-label={t("loadingTitle", { title: t("dashboard") })}>
        <Skeleton className="size-14 shrink-0 rounded-control" />
        <div className="grid gap-2"><Skeleton className="h-8 w-80 max-w-full" /><Skeleton className="h-4 w-64 max-w-full" /></div>
      </div>
      <OverviewContentSkeleton />
    </PageContainer>
  );
}

export function OverviewContentSkeleton() {
  return <>
    <Skeleton className="h-[420px] w-full rounded-surface" />
    <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map(i => <Skeleton key={i} className="h-60 rounded-surface" />)}
    </div>
  </>;
}

export function EmployeesPageSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer width="wide" className="pb-12" aria-label={label}>
      <PeopleSkeleton />
    </PageContainer>
  );
}

export function EmployeeProfilePageSkeleton() {
  return <WorkerProfileSkeleton />;
}

export function MyProfilePageSkeleton() {
  return <WorkerProfileSkeleton />;
}

export function TeamPageSkeleton() {
  return (
    <PageContainer width="wide" className="max-w-6xl pb-16">
      <TeamBandSkeleton />
    </PageContainer>
  );
}

/** Organization: its header and views, then the view that opens (People unless the link asks for another). */
export function OrganizationPageSkeleton({ view = "chart", lens = "people" }: { view?: "chart" | "list" | "plan"; lens?: "people" | "units" }) {
  const t = useTranslations("frame.skeletons");
  // Organization's own shape (D-121, D-130): one header row, then the view filling the height.
  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[600px] flex-col gap-4 px-6 pt-5 pb-6" aria-label={t("organization")}>
      <div className="flex shrink-0 items-center gap-3">
        <Skeleton className="me-2 h-8 w-40" />
        <Skeleton className="h-9 w-[320px] rounded-control" />
        <Skeleton className="h-9 w-[252px] rounded-control" />
        <Skeleton className="ms-auto h-9 w-[88px] rounded-control" />
        <Skeleton className="size-9 rounded-control" />
      </div>
      <div className="org-stage-frame relative min-h-0 flex-1 overflow-hidden rounded-surface bg-section">
        {view === "plan" ? <PlanSkeleton />
          : view === "list" ? <ListSkeleton place />
          : lens === "units" ? <UnitsChartSkeleton place />
          : <PeopleChartSkeleton place />}
      </div>
    </div>
  );
}

export function SettingsPageSkeleton({ section, studio }: { section?: string; studio?: boolean }) {
  const shape = studio ? { width: "studio" as const } : sectionShape(section ?? "");
  return (
    <div className={cn("mx-auto w-full px-6 pt-10 pb-16", shape.width === "studio" ? "max-w-[1240px]" : shape.width === "wide" ? "max-w-[960px]" : "max-w-[760px]")}>
      <Skeleton className="mb-3 h-9 w-56" />
      {shape.bare ? <div className="mb-5" /> : <Skeleton className="mb-8 h-4 w-60" />}
      {shape.body ?? <SettingsSkeleton />}
    </div>
  );
}

/** The dedicated loading skeleton for a core route (module-relative path). */
export function getRoutePageSkeleton(corePath: string): ReactNode {
  if (corePath.startsWith("/insights/reports/"))
    return <ReportsPageSkeleton />;
  if (corePath === "/") return <CoreHomeSkeleton />;
  if (corePath === "/people") return <EmployeesPageSkeleton />;
  if (corePath.startsWith("/import/")) return <ImportRouteSkeleton />;
  if (corePath === "/import") return <ImportDropSkeleton />;
  if (corePath === "/people/invite") return <InviteSkeleton />;
  if (corePath === "/people/add") return <AddPersonSkeleton />;
  if (corePath.startsWith("/people/")) return <EmployeeProfilePageSkeleton />;
  if (corePath === "/profile") return <MyProfilePageSkeleton />;
  if (corePath === "/team" || corePath.startsWith("/team/"))
    return <TeamPageSkeleton />;
  if (corePath === "/organization") return <OrganizationPageSkeleton />;
  if (corePath.startsWith("/organization/units/"))
    return <UnitPageSkeleton />;
  if (corePath === "/org-chart") return <OrganizationPageSkeleton />;
  // A section's own page (/settings/brand) loads in its shape; Administrators at the studio's width.
  if (corePath.startsWith("/settings/roles/")) return <SettingsPageSkeleton studio />;
  if (corePath === "/settings" || corePath.startsWith("/settings/"))
    return <SettingsPageSkeleton section={corePath.split("/").length === 3 ? corePath.split("/")[2] : undefined} />;
  return <PageFallbackSkeleton />;
}

export function UnitPageSkeleton() {
  return (
    <PageContainer width="wide" className="max-w-6xl">
      <Skeleton className="mb-4 h-5 w-32 rounded-detail" />
      <Skeleton className="h-44 w-full rounded-surface" />
      <Skeleton className="mt-8 h-64 w-full rounded-surface" />
    </PageContainer>
  );
}

export function ReportsPageSkeleton() {
  const t = useTranslations("reports");
  return (
    <PageContainer width="wide" className="space-y-[18px] pb-10">
      <div role="status" aria-label={t("loadingReport")} className="space-y-[18px]">
        <div aria-hidden="true" className="space-y-3 pt-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-12 w-2/3" />
        </div>
        <div aria-hidden="true" className="flex flex-wrap gap-2">{[180, 180, 110, 170, 100].map((width, i) => <Skeleton key={i} className="h-10" style={{ width }} />)}</div>
        <div aria-hidden="true" className="grid gap-[18px] lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Skeleton className="h-[372px] rounded-surface" />
          <Skeleton className="h-[372px] rounded-surface" />
        </div>
        <Skeleton aria-hidden="true" className="h-96 rounded-surface" />
      </div>
    </PageContainer>
  );
}

function PageFallbackSkeleton() {
  const t = useTranslations("frame");
  return <PageSkeleton label={t("loadingPage")} />;
}
