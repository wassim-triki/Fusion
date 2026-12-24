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
import { InsightsPageSkeleton } from "./insights-skeletons";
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
    <div aria-hidden="true" className="grid gap-5 rounded-surface bg-section px-7 pt-6 pb-3">
      <div className="flex items-end justify-between gap-5">
        <div className="grid gap-2.5"><Skeleton className="h-10 w-40" /><Skeleton className="h-3.5 w-64" /></div>
        <Skeleton className="h-9 w-48" />
      </div>
      <Skeleton className="h-72 w-full rounded-inset" />
      <div className="flex h-[74px] items-center gap-5 border-t border-border">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-1.5 flex-1 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
    <div aria-hidden="true" className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map(i => (
        <div key={i} className="grid gap-4 rounded-surface bg-card px-5 pt-5">
          <div className="flex items-start justify-between"><div className="grid gap-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-3.5 w-24" /></div><Skeleton className="h-8 w-10" /></div>
          <div className="flex items-center gap-2.5"><Skeleton className="size-10 rounded-full" /><div className="grid gap-2"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-36" /></div></div>
          <div className="flex -space-x-1.5">{[0, 1, 2, 3, 4, 5].map(face => <Skeleton key={face} className="size-7 rounded-full ring-2 ring-card" />)}</div>
          <div className="flex h-14 items-center border-t border-border"><Skeleton className="h-3.5 w-44" /></div>
        </div>
      ))}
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

/** The Team page: the band, then what is coming up and two cards, or the chart. */
export function TeamPageSkeleton({ chart }: { chart?: boolean }) {
  return (
    <PageContainer width="wide" className="max-w-6xl pb-16">
      <TeamBandSkeleton />
      {chart ? <div className="mt-8 h-[clamp(520px,calc(100dvh-8rem),880px)] overflow-hidden rounded-surface"><PeopleChartSkeleton /></div> : (
        <div className="mt-8 grid gap-5">
          <div className="grid gap-12 rounded-surface bg-card p-surface pb-10">
            <div className="flex items-center justify-between"><Skeleton className="h-6 w-28" /><Skeleton className="h-3.5 w-24" /></div>
            <div className="flex items-center justify-between border-t border-border pt-3">{[0, 1, 2, 3, 4].map((day) => <Skeleton key={day} className="h-3 w-14" />)}</div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">{[0, 1].map((card) => (
            <div key={card} className="grid gap-4 rounded-surface bg-card p-surface">
              <Skeleton className="h-6 w-36" />
              <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-full" /><div className="grid gap-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-24" /></div></div>
              <Skeleton className="h-3.5 w-3/5" />
            </div>
          ))}</div>
        </div>
      )}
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
        <h1 className="type-page-title me-2">{t("organization")}</h1>
        <Skeleton className="h-9 w-[320px] rounded-control" />
        <Skeleton className="h-9 w-[252px] rounded-control" />
        <Skeleton className="ms-auto h-9 w-[88px] rounded-control" />
        <Skeleton className="size-9 rounded-control" />
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-surface bg-section">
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
export function getRoutePageSkeleton(corePath: string, params?: URLSearchParams | null): ReactNode {
  if (corePath.startsWith("/insights/reports/"))
    return <ReportsPageSkeleton />;
  if (corePath === "/insights" || corePath.startsWith("/insights/"))
    return <InsightsPageSkeleton tab={corePath.endsWith("/reports") ? "reports" : corePath.endsWith("/performance") ? "performance" : "people"} />;
  if (corePath === "/changes") return <ChangesPageSkeleton />;
  if (corePath === "/") return <CoreHomeSkeleton />;
  if (corePath === "/people") return <EmployeesPageSkeleton />;
  if (corePath.startsWith("/import/")) return <ImportRouteSkeleton />;
  if (corePath === "/import") return <ImportDropSkeleton />;
  if (corePath === "/people/invite") return <InviteSkeleton />;
  if (corePath === "/people/add") return <AddPersonSkeleton />;
  if (corePath.startsWith("/people/")) return <EmployeeProfilePageSkeleton />;
  if (corePath === "/profile") return <MyProfilePageSkeleton />;
  if (corePath === "/team") return <TeamPageSkeleton />;
  if (corePath === "/team/org-chart") return <TeamPageSkeleton chart />;
  if (corePath === "/organization") {
    const view = params?.get("view");
    return <OrganizationPageSkeleton view={view === "list" || view === "plan" ? view : "chart"} lens={params?.get("lens") === "units" ? "units" : "people"} />;
  }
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
      <div className="rounded-surface bg-section px-6 py-6 sm:px-8 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-2.5"><Skeleton className="h-10 w-72 max-w-full" /><Skeleton className="h-4 w-48" /></div>
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-4">
          <div className="flex items-center gap-2.5"><Skeleton className="size-10 rounded-full" /><div className="grid gap-2"><Skeleton className="h-3 w-12" /><Skeleton className="h-3.5 w-28" /></div></div>
          {[0, 1, 2].map((fact) => <div key={fact} className="grid gap-2"><Skeleton className="h-3 w-14" /><Skeleton className="h-3.5 w-10" /></div>)}
        </div>
      </div>
      <div className="mt-8 rounded-surface bg-card p-surface">
        <Skeleton className="h-6 w-24" />
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
          {Array.from({ length: 12 }, (_, person) => (
            <div key={person} className="flex items-center gap-3 rounded-control bg-inlay px-3 py-2.5">
              <Skeleton className="size-10 shrink-0 rounded-full bg-foreground/10" />
              <div className="grid grow gap-2"><Skeleton className="h-3.5 w-3/4 bg-foreground/10" /><Skeleton className="h-3 w-1/2 bg-foreground/10" /></div>
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}

/** Changes and approvals: the search and filters, then the requests waiting. */
export function ChangesPageSkeleton() {
  const t = useTranslations("changes.requests");
  return (
    <PageContainer width="wide" className="space-y-6 pb-12">
      <PageHeader title={t("title")} />
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-9 w-[270px]" />
        {[136, 116, 104].map((width) => <Skeleton key={width} className="h-9" style={{ width }} />)}
      </div>
      <RequestCardsSkeleton />
    </PageContainer>
  );
}

/** Two requests: who, from and to, then who asks and the answers. */
export function RequestCardsSkeleton() {
  return (
    <div aria-busy className="grid gap-5 lg:grid-cols-2">
      {[0, 1].map((request) => (
        <div key={request} className="grid gap-4 rounded-surface bg-card px-6 py-[22px]">
          <div className="flex items-center gap-3.5"><Skeleton className="size-11 rounded-full" /><div className="grid grow gap-2"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-3.5 w-2/5" /></div></div>
          <div className="flex items-center gap-2.5"><Skeleton className="h-8 w-32" /><Skeleton className="h-8 w-36" /></div>
          <div className="mt-4 flex items-center gap-2 border-t pt-3.5"><Skeleton className="size-6 rounded-full" /><Skeleton className="h-3.5 w-28" /><Skeleton className="ms-auto h-9 w-20" /><Skeleton className="h-9 w-36" /></div>
        </div>
      ))}
    </div>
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
