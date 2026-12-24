"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@repo/ds/toast";
import { Building2, CalendarClock, ChevronDown, FileOutput, Joins, List, MoreHorizontal, Network, Plus, Search, Settings2, Upload, UsersRound } from "@repo/ds/icons";
import { coreOrgChartQueryKeys, coreOrganizationQueryKeys, createCoreOrgChartApi, createCoreOrganizationApi, createPlatformApiClient } from "@repo/api";
import {
  canAccessCorePeople, canAccessCoreTeam, canManageCoreEmployees, canManageCoreOrganization, canViewCoreOrganization, useAuth,
  useOrgChartAccess, PageRefusal,
} from "@repo/auth";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Input } from "@repo/ds";
import { OrganizationPageSkeleton as PlaceSkeleton } from "@/shell/route-skeletons";
import { ListSkeleton, PeopleChartSkeleton, UnitsChartSkeleton } from "./organization-skeletons";
import { Segmented } from "@repo/ds/choice";
import { PageHeader, PagePermissionNotice } from "@repo/ds/shell";
import { downloadBlob } from "@/lib/download";
import OrgChartWorkspace from "@/features/org-chart/components/org-chart-workspace";
import { useOrgChart, useOrgChartHistory } from "@/features/org-chart/api/use-org-chart";
import { useChangeRights, useUpcomingChanges } from "@/features/people/changes/use-changes";
import { useOrganizationApi, useOrganizationReadiness, useOrganizationUpcomingChanges } from "../api/use-organization";
import { useStaffing, useStaffingAccess } from "../api/use-staffing";
import { changeEvents, replayDays, timeSpan } from "../model/time";
import { todayCalendarDate } from "../model/workspace-state";
import OrganizationWorkspace, { type OrganizationCommand } from "./organization-workspace";
import { OrganizationPlan, planningDay } from "./organization-plan";
import { usePlannedItems } from "./planned-changes";
import { TimePill } from "./time-bar";

export type OrganizationView = "chart" | "list" | "plan";
export type OrganizationLens = "people" | "units";

/** Replay holds each step long enough for the chart to settle. */
const REPLAY_STEP_MS = 450;
/** Hierarchies read ahead for the structure's change days (B-420); more than this and they load as the date reaches them. */
const PREFETCH_DAYS = 40;

/**
 * Organization as one surface (D-130 to D-132): one header on every view (search, Chart / List / Plan, People / Units,
 * Add and the menu), the chart filling the height on a dot grid, and every view on one dated history. HR and managers
 * move time (a manager over their own team); the structure's viewers move it on Units and List.
 */
export default function OrganizationPlace() {
  const t = useTranslations("organization");
  const tc = useTranslations("orgChart");
  const { user, isLoading } = useAuth();
  const chartAccess = useOrgChartAccess();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const organizationApi = useOrganizationApi();
  const rights = useChangeRights();
  const today = useMemo(() => todayCalendarDate(), []);

  const canStructure = canViewCoreOrganization(user);
  const canPeople = chartAccess.canSee;
  const hr = canAccessCorePeople(user);
  const manager = canAccessCoreTeam(user);
  const canPlanView = hr || canStructure;

  const requestedView = params.get("view");
  const view: OrganizationView =
    requestedView === "list" && canStructure ? "list"
    : requestedView === "plan" && canPlanView ? "plan"
    : "chart";
  const requestedLens = params.get("lens");
  // A link to a unit (or the import's reveal) opens on Units; anything else on People.
  const lens: OrganizationLens =
    view === "list" ? "units"
    : requestedLens === "units" && canStructure ? "units"
    : requestedLens === "people" && canPeople ? "people"
    : !canPeople || ((params.get("unit") || params.get("reveal")) && canStructure) ? "units" : "people";
  const asOf = params.get("asOf") || today;
  // People's other dates are HR's, and a manager's over their own team (D-132); the structure's for whoever sees it.
  const canMoveTime = view === "plan" ? false : lens === "people" ? canPeople && (hr || manager) : canStructure;
  const date = canMoveTime ? asOf : today;

  const readiness = useOrganizationReadiness(canStructure);
  const established = !canStructure || readiness.data?.hasPermanentRoot === true;
  const staffingAccess = useStaffingAccess(date, today);
  const opening = useStaffing(today, canStructure && established);
  const first = opening.data?.firstDate ?? null;
  const unitChanges = useOrganizationUpcomingChanges(canStructure && established);
  const peopleChanges = useUpcomingChanges(hr && established);
  // The slider waits for the company's first day and what's planned, so it doesn't jump once they arrive.
  const timeLoading = (canStructure && (readiness.isLoading || opening.isLoading)) || unitChanges.isLoading || peopleChanges.isLoading;
  const planned = usePlannedItems(peopleChanges.data ?? [], unitChanges.data ?? [], today);
  const span = useMemo(() => timeSpan(first, today, planned.map((item) => item.day)), [first, today, planned]);
  // Every day the slider reaches is read once, as the chart's history (B-419, HR): the People chart, the units' staffing
  // and the List's people all come from it, so moving the date asks Core HR for nothing (B-420).
  const reach = useMemo(
    () => (hr && canPeople && established && !timeLoading && view !== "plan" ? { from: span.lo, to: span.hi } : null),
    [hr, canPeople, established, timeLoading, view, span]
  );
  // Units and List read the chart on the date for their counts and people; the People view reads its own.
  const dated = useOrgChart(view !== "plan" && lens === "units" && canPeople ? (date === today ? null : date) : null, reach);
  // The same history steps Replay on People and Units (it is the one the charts read: no second request).
  const history = useOrgChartHistory(canPeople ? reach : null);
  const wholeChart = dated.data && dated.data.scope === "Tenant" && dated.data.window === null ? dated.data : undefined;
  const unitDays = dated.history?.unitDays;
  const staffing = useStaffing(date, lens === "units" && staffingAccess.counts && established && !wholeChart && !dated.historyWaiting);

  // The structure's hierarchies, read ahead once per change day, so the slider never waits on one.
  useEffect(() => {
    if (!unitDays || lens !== "units" || !canStructure) return;
    const organization = createCoreOrganizationApi(createPlatformApiClient());
    for (const day of unitDays.slice(-PREFETCH_DAYS)) {
      void queryClient.prefetchQuery({ queryKey: coreOrganizationQueryKeys.hierarchy(day), queryFn: ({ signal }) => organization.hierarchy(day, signal), staleTime: 60_000 });
    }
  }, [unitDays, lens, canStructure, queryClient]);

  const navigate = useCallback(
    (next: { view?: OrganizationView; lens?: OrganizationLens; asOf?: string }) => {
      const query = new URLSearchParams(params.toString());
      if (next.view) {
        if (next.view === "chart") query.delete("view");
        else query.set("view", next.view);
      }
      if (next.lens) query.set("lens", next.lens);
      if (next.asOf !== undefined) {
        if (next.asOf === today) query.delete("asOf");
        else query.set("asOf", next.asOf);
      }
      query.delete("reveal");
      const search = query.toString();
      // The view and the date live in the URL, but changing them is client state: the history API updates
      // useSearchParams without a server round trip, so the slider and Replay follow the hand (B-399). The state is
      // null: Next copies its own in, and skips updating useSearchParams for a state that already carries it (B-419).
      // The browser's path keeps the app's base path (/core), which Next's pathname leaves out.
      const path = window.location.pathname;
      window.history.replaceState(null, "", search ? `${path}?${search}` : path);
    },
    [params, today]
  );

  // ── Replay: the company from its first day to today, a step at a time, each step loaded before it shows ──
  const [replaying, setReplaying] = useState(false);
  // While the hand drags the slider, the chart follows it without animating each date.
  const [scrubbing, setScrubbing] = useState(false);
  const [panelWidth, setPanelWidth] = useState(0);
  const [searchTarget, setSearchTarget] = useState<HTMLDivElement | null>(null);
  const [command, setCommand] = useState<OrganizationCommand | null>(null);
  const [planQuery, setPlanQuery] = useState("");
  const run = useRef(0);
  const prefetch = useCallback(
    async (day: string) => {
      // The history holds every step; without it (a manager, a chart too large, or it failed) each step is read ahead.
      if (history.data && day >= history.data.from && day <= history.data.to) return;
      const client = createPlatformApiClient();
      const chart = createCoreOrgChartApi(client);
      if (lens === "people") {
        await queryClient.prefetchQuery({ queryKey: coreOrgChartQueryKeys.chart(day), queryFn: ({ signal }) => chart.chart(day, signal), staleTime: 60_000 });
        return;
      }
      const organization = createCoreOrganizationApi(client);
      await Promise.all([
        queryClient.prefetchQuery({ queryKey: coreOrganizationQueryKeys.hierarchy(day), queryFn: ({ signal }) => organization.hierarchy(day, signal), staleTime: 60_000 }),
        hr ? queryClient.prefetchQuery({ queryKey: coreOrgChartQueryKeys.staffing(day), queryFn: ({ signal }) => chart.staffing(day, signal), staleTime: 60_000 }) : null,
      ]);
    },
    [hr, queryClient, lens, history.data]
  );
  const stop = () => {
    run.current += 1;
    setReplaying(false);
  };
  const replay = async () => {
    if (replaying) return stop();
    const mine = ++run.current;
    setReplaying(true);
    for (const day of replayDays(span, history.data ? changeEvents(history.data) : undefined)) {
      await prefetch(day).catch(() => undefined);
      if (run.current !== mine) return;
      navigate({ asOf: day });
      await new Promise((resolve) => window.setTimeout(resolve, REPLAY_STEP_MS));
      if (run.current !== mine) return;
    }
    setReplaying(false);
  };
  useEffect(() => () => { run.current += 1; }, []);

  if (isLoading || chartAccess.isLoading) {
    return <PlaceSkeleton view={requestedView === "list" || requestedView === "plan" ? requestedView : "chart"} lens={requestedLens === "units" || params.get("unit") || params.get("reveal") ? "units" : "people"} />;
  }
  if (!canStructure && !canPeople) {
    return (
      <div className="p-6">
        <PageHeader title={t("title")} />
        {chartAccess.narrowed ? (
          <PagePermissionNotice title={tc("access.narrowed.title")} description={tc("access.narrowed.description")} />
        ) : (
          <PageRefusal />
        )}
      </div>
    );
  }

  const canManageUnits = canManageCoreOrganization(user);
  const canAddPeople = canManageCoreEmployees(user);
  const plannedCount = (hr ? (peopleChanges.data ?? []).filter((change) => change.effectiveDate > today).length : 0)
    + (unitChanges.data ?? []).filter((change) => !change.isCancelled && change.effectiveDate > today).length;
  const views = [
    { value: "chart" as const, label: t("views.chart"), icon: <Network aria-hidden /> },
    ...(canStructure ? [{ value: "list" as const, label: t("views.list"), icon: <List aria-hidden /> }] : []),
    ...(canPlanView ? [{
      value: "plan" as const,
      icon: <CalendarClock aria-hidden />,
      label: <>{t("views.plan")}{plannedCount ? <b className="ms-1.5 tabular-nums">{plannedCount}</b> : null}</>,
    }] : []),
  ];
  const go = (next: { view?: OrganizationView; lens?: OrganizationLens; asOf?: string }) => { stop(); navigate(next); };
  const unitCommand = (kind: OrganizationCommand["kind"]) => {
    go({ lens: "units", view: view === "plan" ? "chart" : view });
    setCommand((current) => ({ kind, n: (current?.n ?? 0) + 1 }));
  };
  async function exportStructure() {
    try {
      const blob = await organizationApi.exportStructure(date);
      downloadBlob(blob, `Fusion-organization-${date}.xlsx`);
    } catch {
      toast.error(t("export.failed"));
    }
  }

  // Until the slider can show, the place draws the whole view's skeleton, so the stage settles once (D-121).
  const settling = canMoveTime && ((canStructure && readiness.isLoading) || (established && timeLoading));
  const lensBar = view === "chart" && canPeople && canStructure && !settling;
  const time = canMoveTime && established && !timeLoading ? (
    <TimePill
      panelWidth={panelWidth}
      span={span}
      date={date}
      planned={planned.map((item) => ({ day: item.day, title: `${item.title} · ${item.meta}` }))}
      replaying={replaying}
      onScrub={setScrubbing}
      onDate={(next) => go({ asOf: next })}
      onReplay={() => void replay()}
    />
  ) : null;

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[600px] flex-col gap-4 px-6 pt-5 pb-6 max-sm:px-4 max-sm:pb-20">
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <h1 className="type-page-title me-2">{t("title")}</h1>
        <div className="flex min-w-0 max-w-full items-center gap-3 max-sm:order-last max-sm:w-full max-sm:flex-wrap">
          {view === "plan" ? (
            <div className="relative w-[320px] min-w-0 max-sm:w-full">
              <Search className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" aria-label={t("plan.find")} placeholder={t("plan.find")} value={planQuery} onChange={(event) => setPlanQuery(event.target.value)} className="border-border bg-card ps-9" autoComplete="off" />
            </div>
          ) : <div ref={setSearchTarget} className="w-[320px] min-w-0 max-sm:w-full empty:h-control empty:animate-pulse empty:rounded-control empty:bg-muted" />}
          <span data-tour={views.length > 1 ? "organization.views" : undefined} className="inline-flex shrink-0 rounded-control border bg-popover p-1 shadow-overlay select-none">
            <Segmented label={t("views.label")} value={view} onChange={(next) => go({ view: next })} options={views} className="border-0 bg-transparent p-0" />
          </span>
        </div>
        <div className="ms-auto flex items-center gap-2">
          {canAddPeople || (canManageUnits && established) ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button writes data-tour="organization.add"><Plus className="size-4" />{t("add.label")}<ChevronDown className="size-3.5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canAddPeople ? (
                  <DropdownMenuItem asChild>
                    <Link href="/people/add"><Joins className="size-4" />{t("add.person")}</Link>
                  </DropdownMenuItem>
                ) : null}
                {canManageUnits && established ? (
                  <DropdownMenuItem onSelect={() => unitCommand("add-unit")}><Building2 className="size-4" />{t("add.unit")}</DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {canStructure && established ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={t("toolbar.more")}><MoreHorizontal className="size-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canManageUnits ? (
                  <DropdownMenuItem asChild>
                    <Link href="/import"><Upload className="size-4" />{t("toolbar.import")}</Link>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={() => void exportStructure()}><FileOutput className="size-4" />{t("toolbar.export")}</DropdownMenuItem>
                {canManageUnits ? (
                  <DropdownMenuItem onSelect={() => unitCommand("unit-types")}><Settings2 className="size-4" />{t("toolbar.manageTypes")}</DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </header>

      <div data-tour="organization.chart" data-lens-bar={lensBar ? "" : undefined} className="relative min-h-0 flex-1 overflow-hidden rounded-surface bg-section">
        {/* The chart's own choice, on the chart: people or units, top right above the zoom. */}
        {lensBar ? (
          <span data-tour="organization.lens" className="absolute end-3.5 top-3.5 z-20 inline-flex max-sm:top-auto max-sm:bottom-3.5 rounded-control border bg-popover p-1 shadow-overlay select-none">
            <Segmented
              label={t("views.lens")}
              value={lens}
              onChange={(next) => go({ lens: next })}
              className="border-0 bg-transparent p-0"
              options={[
                { value: "people" as const, label: t("views.people"), icon: <UsersRound aria-hidden /> },
                { value: "units" as const, label: t("views.units"), icon: <Building2 aria-hidden /> },
              ]}
            />
          </span>
        ) : null}
        {view === "plan" ? (
          <OrganizationPlan
            people={hr ? (peopleChanges.data ?? []) : []}
            units={unitChanges.data ?? []}
            today={today}
            loading={timeLoading}
            query={planQuery}
            chart={dated.data}
            canPlan={rights.people || canManageUnits}
            canCancel={rights.people}
            canCancelUnits={canManageUnits}
            onSeeDay={(day) => go({ view: "chart", asOf: day })}
            onPlan={() => go({ view: "chart", lens: canPeople ? "people" : "units", asOf: planningDay(today) })}
          />
        ) : settling ? (
          lens === "people" ? <PeopleChartSkeleton place /> : view === "list" ? <ListSkeleton place /> : <UnitsChartSkeleton place />
        ) : lens === "people" ? (
          <>
            <OrgChartWorkspace asOf={date === today ? null : date} replaying={replaying} reach={reach} still={scrubbing} searchTarget={searchTarget} onDate={time ? (day) => go({ asOf: day }) : undefined} onPanel={setPanelWidth} />
            {time}
          </>
        ) : (
          <>
            <OrganizationWorkspace
              staffing={staffingAccess.counts ? staffing.byUnit : undefined}
              chart={wholeChart}
              withHeads={chartAccess.wholeCompany}
              unitDays={unitDays}
              searchTarget={searchTarget}
              command={command}
              onPanel={setPanelWidth}
            />
            {time}
          </>
        )}
      </div>
    </div>
  );
}
